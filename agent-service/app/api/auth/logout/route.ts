import { redirectWith } from "../../../../lib/auth/oidc";
import { clearCookie, SESSION_COOKIE } from "../../../../lib/auth/session";

/**
 * Clears the local portal session only. Keycloak's SSO session is untouched;
 * a full single sign-out needs the post-logout redirect URI registered in realm.json.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(): Response {
  return redirectWith("/", [clearCookie(SESSION_COOKIE)]);
}
