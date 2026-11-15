import { currentCaller } from "../../../../lib/secrets/api";
import { cancelReminder } from "../../../../lib/scheduler/store";

/**
 * Cancels one of the signed-in user's pending reminders. The store only cancels rows that belong to
 * this owner and are still pending, so a user cannot cancel another user's reminder.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type ErrorCode = "unauthorized" | "forbidden_origin" | "invalid_id" | "not_found" | "failed";

function fail(code: ErrorCode, status: number): Response {
  return Response.json({ error: code }, { status });
}

/** Writes must come from this app's own origin. Session cookies are SameSite=Lax, so this is a second check. */
function sameOrigin(req: Request): boolean {
  const base = process.env.APP_PUBLIC_URL;
  if (!base) return false;
  return req.headers.get("origin") === new URL(base).origin;
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!sameOrigin(req)) return fail("forbidden_origin", 403);
  const caller = await currentCaller();
  if (!caller) return fail("unauthorized", 401);

  const { id } = await params;
  if (!/^[1-9][0-9]{0,18}$/.test(id)) return fail("invalid_id", 400);

  try {
    const cancelled = await cancelReminder(caller.owner, id);
    if (!cancelled) return fail("not_found", 404);
    return Response.json({ ok: true });
  } catch {
    return fail("failed", 500);
  }
}
