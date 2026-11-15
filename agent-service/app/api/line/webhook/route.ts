import { after } from "next/server";
import { getLineConfig } from "../../../../lib/line/config";
import { handleLineEvent, type LineEvent } from "../../../../lib/line/bridge";
import { verifyLineSignature } from "../../../../lib/line/signature";

/**
 * LINE Messaging API webhook: POST /api/line/webhook.
 * Reached through the ngrok tunnel (see docker-compose.yml, service "ngrok").
 * Unauthenticated by design: LINE signs each request with the channel secret, and that is checked here.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type WebhookBody = { events?: LineEvent[] };

export async function POST(req: Request): Promise<Response> {
  let cfg;
  try {
    cfg = await getLineConfig();
  } catch (err) {
    // Log the reason (names only, never values); the caller gets a generic 503.
    console.error("LINE webhook: not ready:", err instanceof Error ? err.message : "unknown error");
    return Response.json({ error: "LINE is not configured" }, { status: 503 });
  }

  // Verify against the exact bytes LINE sent, before parsing.
  const raw = await req.text();
  if (!verifyLineSignature(raw, req.headers.get("x-line-signature"), cfg.channelSecret)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // LINE expects a fast 200. Process events after the response has been sent.
  // The reply token is valid for about a minute, so the handler does not wait on the webhook caller.
  const events = Array.isArray(body.events) ? body.events : [];
  if (events.length > 0) {
    after(async () => {
      for (const event of events) {
        await handleLineEvent(event);
      }
    });
  }
  return new Response(null, { status: 200 });
}
