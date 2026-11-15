import { buildSession, oidcConfig, redirectWith, requestToken } from "../../../../../lib/auth/oidc";
import {
  clearCookie,
  parseCookies,
  safeNext,
  SESSION_COOKIE,
  SESSION_MAX_AGE_S,
  setCookie,
  seal,
  TX_COOKIE,
  unseal,
  type LoginTx,
} from "../../../../../lib/auth/session";

/** Keycloak redirects here after login. Exchanges the code and starts a session. */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const tx = unseal<LoginTx>(parseCookies(req.headers.get("cookie"))[TX_COOKIE]);
  const clearTx = clearCookie(TX_COOKIE);

  const fail = (status: number, message: string): Response =>
    new Response(message, {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Set-Cookie": clearTx },
    });

  if (url.searchParams.get("error")) return fail(401, "Sign-in was cancelled or failed.");

  const code = url.searchParams.get("code");
  if (!tx || !code || url.searchParams.get("state") !== tx.state) {
    return fail(400, "Invalid or expired sign-in attempt. Please try again.");
  }

  try {
    const tok = await requestToken({
      grant_type: "authorization_code",
      code,
      redirect_uri: oidcConfig().redirectUri,
      code_verifier: tx.verifier,
    });
    const session = await buildSession(tok);
    return redirectWith(safeNext(tx.next), [
      clearTx,
      setCookie(SESSION_COOKIE, seal(session), SESSION_MAX_AGE_S),
    ]);
  } catch (err) {
    // Log the reason but never the tokens.
    console.error("OIDC callback failed:", err instanceof Error ? err.message : err);
    return fail(502, "Could not complete sign-in.");
  }
}
