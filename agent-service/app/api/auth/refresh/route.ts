import { buildSession, redirectWith, requestToken } from "../../../../lib/auth/oidc";
import {
  clearCookie,
  parseCookies,
  safeNext,
  SESSION_COOKIE,
  SESSION_MAX_AGE_S,
  seal,
  setCookie,
  unseal,
  type Session,
} from "../../../../lib/auth/session";

/**
 * Refresh an expired access token using the refresh token, then return to `next`.
 * If refresh fails, clear the session and restart login.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request): Promise<Response> {
  const next = safeNext(new URL(req.url).searchParams.get("next"));
  const session = unseal<Session>(parseCookies(req.headers.get("cookie"))[SESSION_COOKIE]);
  const loginAgain = () =>
    redirectWith(`/api/auth/login?next=${encodeURIComponent(next)}`, [clearCookie(SESSION_COOKIE)]);

  if (!session?.rt) return loginAgain();

  try {
    const tok = await requestToken({ grant_type: "refresh_token", refresh_token: session.rt });
    const refreshed = await buildSession(tok, session.rt);
    return redirectWith(next, [setCookie(SESSION_COOKIE, seal(refreshed), SESSION_MAX_AGE_S)]);
  } catch {
    return loginAgain();
  }
}
