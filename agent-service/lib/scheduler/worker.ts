import cron from "node-cron";
import { appendChatTurn, loadChatHistory } from "../line/chats";
import { askOpenWebUI, type OpenWebUIConnection } from "../line/chat";
import { getLineOwnerSub, getOpenWebUIConnection, readLineState } from "../line/config";
import { pushMessage } from "../line/api";
import { toLineMessages } from "../line/bridge";
import { buildVariables, readUserProfile } from "../line/profile";
import { loadBotToolIds } from "../line/tools";
import {
  claimDueReminders,
  markReminderDone,
  markReminderFailed,
  releaseReminder,
  type DueReminder,
} from "./store";

/**
 * Fires due reminders by posting them into the Open WebUI chat they were created from.
 *
 * node-cron runs runSchedulerTick() every 30 seconds inside the agent-service process, started from
 * instrumentation.ts (Node runtime only). It assumes a single replica.
 *
 * Config: OPEN_WEBUI_URL (env) and the LINE credential open_webui_api_key (set with line_set_credentials).
 * Without both, a tick does nothing and due reminders stay pending.
 */

const TICK_EXPRESSION = "*/30 * * * * *"; // six fields: seconds, minute, hour, day, month, weekday
const BATCH_SIZE = 10;
const HISTORY_MESSAGES = 20;
const TIMEOUT_MS = 15_000;

// Errors that may clear up on their own (bad or missing key, Open WebUI down, network). The reminder
// goes back to pending and is retried on a later tick. Anything else (for example, the chat was
// deleted) marks the reminder as failed.
const TRANSIENT = /HTTP (401|403|5\d\d)|fetch failed|ECONN|ETIMEDOUT|aborted|timed out|TimeoutError/i;

type WorkerState = { task: ReturnType<typeof cron.schedule> };
const globalForWorker = globalThis as unknown as { __schedulerWorker?: WorkerState };

/** Starts the 30-second tick once per process. Hot reloads reuse the running task. */
export function startSchedulerWorker(): void {
  if (globalForWorker.__schedulerWorker) return;
  const task = cron.schedule(TICK_EXPRESSION, () => void runSchedulerTick(), { noOverlap: true });
  globalForWorker.__schedulerWorker = { task };
  console.log("scheduler: worker started (every 30s)");
}

// A skipped tick repeats every 30 seconds, so the warning is logged at most once per interval below.
const SKIP_LOG_INTERVAL_MS = 10 * 60 * 1000;
let lastSkipLog = 0;

export async function runSchedulerTick(): Promise<void> {
  try {
    const conn = await getOpenWebUIConnection();
    if (!conn) {
      // Reminders stay pending until the URL and key are configured.
      const now = Date.now();
      if (now - lastSkipLog >= SKIP_LOG_INTERVAL_MS) {
        lastSkipLog = now;
        console.warn(
          "scheduler: tick skipped: OPEN_WEBUI_URL is not set or no open_webui_api_key is saved (line_set_credentials)",
        );
      }
      return;
    }
    const due = await claimDueReminders(BATCH_SIZE);
    if (due.length > 0) console.log(`scheduler: claimed ${due.length} due reminder(s)`);
    for (const reminder of due) await deliver(conn, reminder);
  } catch (err) {
    console.error("scheduler: tick failed:", err instanceof Error ? err.message : err);
  }
}

/** The model the chat was using, so the saved message matches the chat's model. */
async function chatModel(conn: OpenWebUIConnection, chatId: string): Promise<string> {
  const res = await fetch(`${conn.baseUrl}/api/v1/chats/${encodeURIComponent(chatId)}`, {
    headers: { Authorization: `Bearer ${conn.apiKey}` },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`chat not available: HTTP ${res.status}`);
  const data = (await res.json()) as { chat?: { models?: unknown } };
  const models = data.chat?.models;
  return Array.isArray(models) && typeof models[0] === "string" ? models[0] : "unknown";
}

async function deliver(conn: OpenWebUIConnection, reminder: DueReminder): Promise<void> {
  if (!reminder.chatId) {
    await markReminderFailed(reminder.id, "no chat to deliver into");
    return;
  }
  try {
    const model = await chatModel(conn, reminder.chatId);
    // Run the task through the model, with the chat's recent history as context, then post the answer.
    const history = await loadChatHistory(conn, reminder.chatId, HISTORY_MESSAGES);
    const prompt = `This is a scheduled task, due now. Carry it out and reply with the result:\n\n${reminder.message}`;
    // Same tools and profile variables as the LINE bot, so a task can use the same integrations.
    const toolIds = await loadBotToolIds();
    const owner = await getLineOwnerSub();
    const variables = owner ? buildVariables(await readUserProfile(owner)) : undefined;
    const answer = await askOpenWebUI(conn, model, [...history, { role: "user", content: prompt }], {
      toolIds,
      variables,
    });
    await appendChatTurn(conn, reminder.chatId, model, `(Scheduled task) ${reminder.message}`, answer);
    if (reminder.lineTo) {
      // Failure here must not release the reminder: the chat already has the answer, and a retry would run the model again.
      try {
        await pushAnswerToLine(reminder.lineTo, answer);
      } catch (err) {
        console.warn(`scheduler: reminder ${reminder.id} saved to chat but LINE push failed: ${errorText(err)}`);
      }
    }
    await markReminderDone(reminder.id);
  } catch (err) {
    const reason = err instanceof Error ? err.message : "delivery failed";
    if (TRANSIENT.test(reason)) {
      console.warn(`scheduler: reminder ${reminder.id} will retry: ${reason}`);
      await releaseReminder(reminder.id);
    } else {
      console.warn(`scheduler: reminder ${reminder.id} failed: ${reason}`);
      await markReminderFailed(reminder.id, reason);
    }
  }
}

/** Sends the answer to a LINE conversation, marked with the clock emoji like the chat version. */
async function pushAnswerToLine(lineTo: string, answer: string): Promise<void> {
  const { stored } = await readLineState();
  if (!stored.channelAccessToken) throw new Error("LINE channel access token is not saved");
  await pushMessage(stored.channelAccessToken, lineTo, toLineMessages(`⏰ ${answer}`));
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : "unknown error";
}
