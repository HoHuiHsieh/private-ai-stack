import type { McpServerDef } from "../server";
import { ownerOf } from "../owner";
import { chatIdOf } from "../openwebui";
import { isChatIdShape, lineConversationOwnsChat, ownerCanAccessChat } from "../../scheduler/chat-access";
import {
  cancelReminder,
  countPending,
  createReminder,
  listReminders,
  OWNER_VISIBLE_STATUSES,
  type ReminderStatus,
} from "../../scheduler/store";

/**
 * Served at /api/mcp/scheduler. Reminders are private to the token's owner (its `sub`).
 * A reminder is delivered into the Open WebUI chat the request came from, so scheduling needs that chat id.
 */

const MAX_MESSAGE_CHARS = 500;
const MAX_PENDING_PER_OWNER = 100;
const MAX_HORIZON_MS = 366 * 24 * 60 * 60 * 1000;
const LIST_LIMIT = 50;

/** ISO 8601 with an explicit offset or Z, so the server timezone never decides the meaning. */
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:?\d{2})$/;

export const schedulerServer: McpServerDef = {
  name: "scheduler",
  version: "0.1.0",
  tools: [
    {
      name: "schedule_reminder",
      description:
        "Schedule a task for this chat at a future time. At that time the assistant carries out the message as a task and posts its answer into this chat. run_at must be an ISO 8601 timestamp with a timezone offset, e.g. 2026-11-20T09:00:00+08:00. Returns the reminder id.",
      inputSchema: {
        type: "object",
        properties: {
          message: { type: "string", description: `What to remind about (max ${MAX_MESSAGE_CHARS} characters)` },
          run_at: { type: "string", description: "When to fire, ISO 8601 with offset, e.g. 2026-11-20T09:00:00+08:00" },
          chat_id: {
            type: "string",
            description: "Chat id to deliver into. Only needed in LINE conversations: use the id given in the conversation context.",
          },
          line_conversation_id: {
            type: "string",
            description: "LINE conversation id from the conversation context. Only needed in LINE conversations, with chat_id.",
          },
        },
        required: ["message", "run_at"],
        additionalProperties: false,
      },
      handler: async (args, ctx) => {
        const owner = ownerOf(ctx);
        // Delivery goes into a chat. Open WebUI forwards the id in the request header. LINE requests
        // carry none, so the model passes the id from the conversation context, checked against Open WebUI.
        let chatId = chatIdOf(ctx);
        let lineTo: string | null = null;
        if (!chatId && args.chat_id !== undefined) {
          if (!isChatIdShape(args.chat_id)) throw new Error('"chat_id" must be a chat id (UUID)');
          if (!(await ownerCanAccessChat(args.chat_id))) {
            throw new Error('"chat_id" does not name a chat this account can access');
          }
          chatId = args.chat_id;
          // A LINE conversation also gets the answer pushed to LINE. Only accepted if it is mapped to this chat.
          if (args.line_conversation_id !== undefined) {
            if (typeof args.line_conversation_id !== "string" || !/^[A-Za-z0-9]{1,64}$/.test(args.line_conversation_id)) {
              throw new Error('"line_conversation_id" is not a valid LINE id');
            }
            if (!(await lineConversationOwnsChat(args.line_conversation_id, chatId))) {
              throw new Error('"line_conversation_id" is not the LINE conversation for this chat');
            }
            lineTo = args.line_conversation_id;
          }
        }
        if (!chatId) {
          throw new Error(
            "No chat id is available, so the reminder has nowhere to be delivered. Call this from an Open WebUI chat, or pass chat_id.",
          );
        }
        if (typeof args.message !== "string" || args.message.trim() === "") {
          throw new Error('"message" must be a non-empty string');
        }
        const message = args.message.trim();
        if (message.length > MAX_MESSAGE_CHARS) {
          throw new Error(`"message" must be at most ${MAX_MESSAGE_CHARS} characters`);
        }
        if (typeof args.run_at !== "string" || !ISO_WITH_OFFSET.test(args.run_at)) {
          throw new Error('"run_at" must be ISO 8601 with a timezone offset, e.g. 2026-11-20T09:00:00+08:00');
        }
        const runAt = new Date(args.run_at);
        if (Number.isNaN(runAt.getTime())) throw new Error('"run_at" is not a valid date');
        const now = Date.now();
        if (runAt.getTime() <= now) throw new Error('"run_at" must be in the future');
        if (runAt.getTime() - now > MAX_HORIZON_MS) throw new Error('"run_at" must be within 366 days');

        if ((await countPending(owner)) >= MAX_PENDING_PER_OWNER) {
          throw new Error(`You already have ${MAX_PENDING_PER_OWNER} pending reminders. Cancel some first.`);
        }
        const reminder = await createReminder(owner, message, runAt, chatId, lineTo);
        return JSON.stringify(reminder, null, 2);
      },
    },
    {
      name: "list_reminders",
      description: `List your reminders, soonest first (up to ${LIST_LIMIT}). Defaults to pending ones.`,
      inputSchema: {
        type: "object",
        properties: {
          status: {
            type: "string",
            description: "pending, done, failed, cancelled, or all (default pending)",
          },
        },
        additionalProperties: false,
      },
      handler: async (args, ctx) => {
        const owner = ownerOf(ctx);
        const raw = args.status === undefined ? "pending" : args.status;
        if (raw !== "all" && (typeof raw !== "string" || !OWNER_VISIBLE_STATUSES.includes(raw as ReminderStatus))) {
          throw new Error('"status" must be pending, done, failed, cancelled, or all');
        }
        const status = raw === "all" ? null : (raw as ReminderStatus);
        const reminders = await listReminders(owner, status, LIST_LIMIT);
        return JSON.stringify(reminders, null, 2);
      },
    },
    {
      name: "cancel_reminder",
      description: "Cancel one of your pending reminders by id. Fails for reminders that already fired or were cancelled.",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string", description: "Reminder id from schedule_reminder or list_reminders" } },
        required: ["id"],
        additionalProperties: false,
      },
      handler: async (args, ctx) => {
        const owner = ownerOf(ctx);
        if (typeof args.id !== "string" || !/^\d+$/.test(args.id)) {
          throw new Error('"id" must be a reminder id, a string of digits');
        }
        const cancelled = await cancelReminder(owner, args.id);
        if (!cancelled) throw new Error(`No pending reminder with id ${args.id} belongs to you`);
        return `Reminder ${args.id} cancelled.`;
      },
    },
  ],
};
