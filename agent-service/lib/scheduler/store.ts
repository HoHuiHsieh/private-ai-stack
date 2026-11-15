import { query } from "../db/pool";

/**
 * Persistence for scheduled reminders. Each row belongs to one owner (the token's `sub`), and every
 * owner-facing query filters by owner, so one user can never see or cancel another user's reminders.
 *
 * Status:
 *   pending    waiting to fire
 *   firing     claimed by the worker, delivery in progress
 *   done       delivered into chat_id
 *   failed     delivery failed; delivery_error says why
 *   cancelled  removed by its owner
 *
 * chat_id is the Open WebUI chat the request came from. The worker posts the reminder there.
 */

export type ReminderStatus = "pending" | "firing" | "done" | "failed" | "cancelled";

/** Statuses an owner may filter by in list_reminders. */
export const OWNER_VISIBLE_STATUSES: ReminderStatus[] = ["pending", "done", "failed", "cancelled"];

export type Reminder = {
  id: string;
  message: string;
  runAt: string;
  status: ReminderStatus;
  createdAt: string;
};

/** A reminder the worker has claimed and must deliver. lineTo is set for reminders created from LINE. */
export type DueReminder = { id: string; message: string; chatId: string | null; lineTo: string | null };

// A row stuck in "firing" (the process died mid-delivery) is handed out again after this long.
const STALE_CLAIM_INTERVAL = "10 minutes";

type Row = { id: string; message: string; run_at: Date; status: ReminderStatus; created_at: Date };

let tableReady: Promise<void> | null = null;

/** Creates the table, adds columns to older layouts, and creates indexes on first use. Safe to call repeatedly. */
function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = query(
      `CREATE TABLE IF NOT EXISTS scheduled_reminders (
         id             bigserial   PRIMARY KEY,
         owner          text        NOT NULL,
         message        text        NOT NULL,
         run_at         timestamptz NOT NULL,
         status         text        NOT NULL DEFAULT 'pending',
         created_at     timestamptz NOT NULL DEFAULT now(),
         fired_at       timestamptz,
         claimed_at     timestamptz,
         chat_id        text,
         delivery_error text
       );
       ALTER TABLE scheduled_reminders ADD COLUMN IF NOT EXISTS chat_id text;
       ALTER TABLE scheduled_reminders ADD COLUMN IF NOT EXISTS claimed_at timestamptz;
       ALTER TABLE scheduled_reminders ADD COLUMN IF NOT EXISTS delivery_error text;
       ALTER TABLE scheduled_reminders ADD COLUMN IF NOT EXISTS line_to text;
       CREATE INDEX IF NOT EXISTS scheduled_reminders_due ON scheduled_reminders (status, run_at);
       CREATE INDEX IF NOT EXISTS scheduled_reminders_owner ON scheduled_reminders (owner, status);`,
    ).then(
      () => undefined,
      (err) => {
        tableReady = null; // retry on the next call
        throw err;
      },
    );
  }
  return tableReady;
}

function toReminder(row: Row): Reminder {
  return {
    id: row.id,
    message: row.message,
    runAt: row.run_at.toISOString(),
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

/** Number of pending reminders this owner has. Used to cap how many one user can queue. */
export async function countPending(owner: string): Promise<number> {
  await ensureTable();
  const res = await query<{ n: string }>(
    "SELECT count(*)::text AS n FROM scheduled_reminders WHERE owner = $1 AND status = 'pending'",
    [owner],
  );
  return Number(res.rows[0].n);
}

export async function createReminder(
  owner: string,
  message: string,
  runAt: Date,
  chatId: string,
  lineTo: string | null,
): Promise<Reminder> {
  await ensureTable();
  const res = await query<Row>(
    `INSERT INTO scheduled_reminders (owner, message, run_at, chat_id, line_to)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id::text AS id, message, run_at, status, created_at`,
    [owner, message, runAt.toISOString(), chatId, lineTo],
  );
  return toReminder(res.rows[0]);
}

/** The owner's reminders, soonest first. status null returns every status except "firing". */
export async function listReminders(owner: string, status: ReminderStatus | null, limit: number): Promise<Reminder[]> {
  await ensureTable();
  const res = await query<Row>(
    `SELECT id::text AS id, message, run_at, status, created_at
       FROM scheduled_reminders
      WHERE owner = $1
        AND ($2::text IS NULL AND status <> 'firing' OR status = $2)
      ORDER BY run_at ASC
      LIMIT $3`,
    [owner, status, limit],
  );
  return res.rows.map(toReminder);
}

/** Cancels a pending reminder the owner holds. Returns false if no such pending reminder exists. */
export async function cancelReminder(owner: string, id: string): Promise<boolean> {
  await ensureTable();
  const res = await query(
    "UPDATE scheduled_reminders SET status = 'cancelled' WHERE id = $1::bigint AND owner = $2 AND status = 'pending'",
    [id, owner],
  );
  return (res.rowCount ?? 0) > 0;
}

/**
 * Claims up to `limit` due reminders for delivery. SKIP LOCKED lets several workers run without
 * handing the same row to two of them. Rows left in "firing" past the stale interval are reclaimed.
 */
export async function claimDueReminders(limit: number): Promise<DueReminder[]> {
  await ensureTable();
  const res = await query<{ id: string; message: string; chat_id: string | null; line_to: string | null }>(
    `UPDATE scheduled_reminders
        SET status = 'firing', claimed_at = now()
      WHERE id IN (
        SELECT id FROM scheduled_reminders
         WHERE (status = 'pending' AND run_at <= now())
            OR (status = 'firing' AND claimed_at < now() - interval '${STALE_CLAIM_INTERVAL}')
         ORDER BY run_at ASC
         LIMIT $1
         FOR UPDATE SKIP LOCKED
      )
      RETURNING id::text AS id, message, chat_id, line_to`,
    [limit],
  );
  return res.rows.map((r) => ({ id: r.id, message: r.message, chatId: r.chat_id, lineTo: r.line_to }));
}

export async function markReminderDone(id: string): Promise<void> {
  await query("UPDATE scheduled_reminders SET status = 'done', fired_at = now() WHERE id = $1::bigint", [id]);
}

export async function markReminderFailed(id: string, reason: string): Promise<void> {
  // Keep the reason short and free of user content.
  await query(
    "UPDATE scheduled_reminders SET status = 'failed', fired_at = now(), delivery_error = $2 WHERE id = $1::bigint",
    [id, reason.slice(0, 300)],
  );
}

/** Puts a claimed reminder back to pending so a later tick retries it. */
export async function releaseReminder(id: string): Promise<void> {
  await query(
    "UPDATE scheduled_reminders SET status = 'pending', claimed_at = NULL, delivery_error = NULL WHERE id = $1::bigint AND status = 'firing'",
    [id],
  );
}
