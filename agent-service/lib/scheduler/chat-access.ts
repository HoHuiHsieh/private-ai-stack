import { getLineOwnerSub, getOpenWebUIConnection, LINE_SERVICE } from "../line/config";
import { getSecret } from "../secrets/store";

/**
 * A chat id given by the model (for LINE requests) is trusted only if the owner's Open WebUI key can
 * read that chat. Open WebUI answers 200 only for chats that account can access.
 */

const CHAT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isChatIdShape(value: unknown): value is string {
  return typeof value === "string" && CHAT_ID.test(value);
}

/**
 * True when this LINE conversation id is the one mapped to chatId. The bridge stores that mapping
 * as the LINE secret chat_<conversationId> (see lib/line/chats.ts), so this proves the link is real.
 */
export async function lineConversationOwnsChat(conversationId: string, chatId: string): Promise<boolean> {
  const owner = await getLineOwnerSub();
  if (!owner) return false;
  const stored = await getSecret(owner, LINE_SERVICE, `chat_${conversationId}`);
  return stored === chatId;
}

/** True when the chat exists and the owner's Open WebUI key can read it. */
export async function ownerCanAccessChat(chatId: string): Promise<boolean> {
  const conn = await getOpenWebUIConnection();
  if (!conn) return false;
  try {
    const res = await fetch(`${conn.baseUrl}/api/v1/chats/${encodeURIComponent(chatId)}`, {
      headers: { Authorization: `Bearer ${conn.apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
