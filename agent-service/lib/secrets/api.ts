import { oidcConfig, getSession } from "../auth/oidc";
import { verifyJwt } from "../mcp/auth";

/**
 * Who is calling the secrets API. The owner is the verified token's `sub`. Admin
 * status comes from the realm role `admin` in the verified access token, so
 * neither value is taken from the request body.
 */
export type Caller = { owner: string; admin: boolean };

export const ADMIN_ROLE = "admin";

export async function currentCaller(): Promise<Caller | null> {
  const session = await getSession();
  if (!session || session.exp <= Math.floor(Date.now() / 1000)) return null;

  const cfg = oidcConfig();
  let claims: Record<string, unknown>;
  try {
    claims = await verifyJwt(session.at, cfg.issuer, cfg.jwksUrl, undefined);
  } catch {
    return null; // expired or invalid token: the caller must sign in again
  }
  if (typeof claims.sub !== "string" || claims.sub.length === 0) return null;

  const realm = claims.realm_access as { roles?: unknown } | undefined;
  const roles = Array.isArray(realm?.roles) ? realm.roles : [];
  return { owner: claims.sub, admin: roles.includes(ADMIN_ROLE) };
}
