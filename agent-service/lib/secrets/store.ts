import { query } from "../db/pool";
import { decryptSecret, encryptSecret } from "./crypto";

/**
 * Secrets table in the pgvector database (the agent database).
 *
 * Two scopes share the table:
 *  - private: owned by one user (the token's `sub`), identified by (owner, service, name).
 *  - public:  owned by PUBLIC_OWNER, readable by every user as a fallback.
 *
 * Reads (`getSecret`, `getSecretMeta`) check the caller's private secret first, then the
 * public one. Writes and deletes only touch the caller's private secret, except
 * `setPublicSecret`, which is for trusted server-side code and is not exposed to tools.
 * No caller can read another user's private secret, because every private lookup filters
 * on the owner. Values are encrypted with SECRETS_ENCRYPTION_KEY (see crypto.ts).
 *
 * Callers must never return a value to a model or log it. `getSecretMeta` is the
 * safe way to report status.
 */

/**
 * Owner value for public secrets. It is the empty string, which `ownerOf` never returns
 * (it rejects a missing or empty `sub`), so a user can never collide with it.
 */
export const PUBLIC_OWNER = "";

export type SecretMeta = {
  service: string;
  name: string;
  scope: "private" | "public";
  updatedAt: string;
  updatedBy: string;
};

let tableReady: Promise<void> | null = null;

/**
 * Creates the table on first use, and migrates the earlier shared layout (one row per
 * service and name) to per-owner rows. A legacy row belongs to whoever last updated it.
 * Safe to call repeatedly.
 */
export function ensureSecretsTable(): Promise<void> {
  if (!tableReady) {
    tableReady = query(
      `CREATE TABLE IF NOT EXISTS service_secrets (
         owner      text        NOT NULL,
         service    text        NOT NULL,
         name       text        NOT NULL,
         ciphertext text        NOT NULL,
         updated_by text        NOT NULL,
         updated_at timestamptz NOT NULL DEFAULT now(),
         PRIMARY KEY (owner, service, name)
       );
       ALTER TABLE service_secrets ADD COLUMN IF NOT EXISTS owner text;
       UPDATE service_secrets SET owner = COALESCE(updated_by, 'legacy') WHERE owner IS NULL;
       ALTER TABLE service_secrets ALTER COLUMN owner SET NOT NULL;
       DO $$
       BEGIN
         IF NOT EXISTS (
           SELECT 1 FROM information_schema.table_constraints
           WHERE table_name = 'service_secrets' AND constraint_name = 'service_secrets_owner_pkey'
         ) THEN
           ALTER TABLE service_secrets DROP CONSTRAINT IF EXISTS service_secrets_pkey;
           ALTER TABLE service_secrets ADD CONSTRAINT service_secrets_owner_pkey PRIMARY KEY (owner, service, name);
         END IF;
       END $$;`,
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

export async function setSecret(owner: string, service: string, name: string, value: string): Promise<void> {
  await ensureSecretsTable();
  await query(
    `INSERT INTO service_secrets (owner, service, name, ciphertext, updated_by, updated_at)
     VALUES ($1, $2, $3, $4, $1, now())
     ON CONFLICT (owner, service, name)
     DO UPDATE SET ciphertext = EXCLUDED.ciphertext, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [owner, service, name, encryptSecret(value)],
  );
}

/** Stores a public secret that every user can read when they have no private one. */
export async function setPublicSecret(service: string, name: string, value: string, updatedBy: string): Promise<void> {
  await ensureSecretsTable();
  await query(
    `INSERT INTO service_secrets (owner, service, name, ciphertext, updated_by, updated_at)
     VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (owner, service, name)
     DO UPDATE SET ciphertext = EXCLUDED.ciphertext, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [PUBLIC_OWNER, service, name, encryptSecret(value), updatedBy],
  );
}

/**
 * Writes a public secret only if none exists yet. Returns true when this call wrote it.
 * For one-time claims, such as recording which account owns a bot. Never overwrites.
 */
export async function claimPublicSecret(service: string, name: string, value: string, updatedBy: string): Promise<boolean> {
  await ensureSecretsTable();
  const res = await query(
    `INSERT INTO service_secrets (owner, service, name, ciphertext, updated_by, updated_at)
     VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (owner, service, name) DO NOTHING`,
    [PUBLIC_OWNER, service, name, encryptSecret(value), updatedBy],
  );
  return res.rowCount === 1;
}

type Found = { scope: "private" | "public"; ciphertext: string; updated_at: Date; updated_by: string };

/** The owner's private row if it exists, otherwise the public row, otherwise null. */
async function findSecret(owner: string, service: string, name: string): Promise<Found | null> {
  await ensureSecretsTable();
  const res = await query<{ owner: string; ciphertext: string; updated_at: Date; updated_by: string }>(
    `SELECT owner, ciphertext, updated_at, updated_by FROM service_secrets
     WHERE service = $1 AND name = $2 AND owner IN ($3, $4)
     ORDER BY (owner = $3) DESC
     LIMIT 1`,
    [service, name, owner, PUBLIC_OWNER],
  );
  const row = res.rows[0];
  if (!row) return null;
  const scope = row.owner === PUBLIC_OWNER ? "public" : "private";
  return { scope, ciphertext: row.ciphertext, updated_at: row.updated_at, updated_by: row.updated_by };
}

/** The decrypted private value, else the public value, or null if neither is set. */
export async function getSecret(owner: string, service: string, name: string): Promise<string | null> {
  const found = await findSecret(owner, service, name);
  return found ? decryptSecret(found.ciphertext) : null;
}

/** Status only: never includes the value. Reports which scope the value would come from. */
export async function getSecretMeta(owner: string, service: string, name: string): Promise<SecretMeta | null> {
  const found = await findSecret(owner, service, name);
  if (!found) return null;
  return {
    service,
    name,
    scope: found.scope,
    updatedAt: found.updated_at.toISOString(),
    updatedBy: found.updated_by,
  };
}

/** Deletes the owner's secret. Returns true if a row was removed. */
export async function deleteSecret(owner: string, service: string, name: string): Promise<boolean> {
  await ensureSecretsTable();
  const res = await query("DELETE FROM service_secrets WHERE owner = $1 AND service = $2 AND name = $3", [owner, service, name]);
  return (res.rowCount ?? 0) > 0;
}

/** Metadata for the caller's private secrets and all public ones. Never includes values. */
export async function listSecrets(owner: string): Promise<SecretMeta[]> {
  await ensureSecretsTable();
  const res = await query<{ owner: string; service: string; name: string; updated_at: Date; updated_by: string }>(
    `SELECT owner, service, name, updated_at, updated_by FROM service_secrets
     WHERE owner IN ($1, $2)
     ORDER BY service, name`,
    [owner, PUBLIC_OWNER],
  );
  return res.rows.map((row) => ({
    service: row.service,
    name: row.name,
    scope: row.owner === PUBLIC_OWNER ? "public" : "private",
    updatedAt: row.updated_at.toISOString(),
    updatedBy: row.updated_by,
  }));
}
