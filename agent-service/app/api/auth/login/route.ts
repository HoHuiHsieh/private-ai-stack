import { createHash } from "node:crypto";
import { oidcConfig, redirectWith } from "../../../../lib/auth/oidc";
import { randomToken, safeNext, seal, setCookie, TX_COOKIE, TX_MAX_AGE_S, type LoginTx } from "../../../../lib/auth/session";

/** Start the Keycloak login: authorization code flow with PKCE. */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(req: Request): Response {
  const cfg = oidcConfig();
  const next = safeNext(new URL(req.url).searchParams.get("next"));

  const state = randomToken(24);
  const verifier = randomToken(32);
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const authorize = new URL(cfg.authEndpoint);
  authorize.search = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: "code",
    scope: "openid profile email",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();

  const tx: LoginTx = { state, verifier, next };
  return redirectWith(authorize.toString(), [setCookie(TX_COOKIE, seal(tx), TX_MAX_AGE_S)]);
}
