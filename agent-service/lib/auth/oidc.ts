import { cookies } from "next/headers";
import { verifyJwt } from "../mcp/auth";
import { SESSION_COOKIE, unseal, type Session } from "./session";

/**
 * Keycloak OIDC client for the portal. Uses the `agent-service` confidential
 * client already defined in keycloak/realm.json.
 *
 * Env (names only, set in .env / .env.dev):
 *   OIDC_ISSUER              https://<AUTH_HOST>/realms/<KC_REALM>
 *   APP_PUBLIC_URL           public base URL of agent-service (already used by realm.json)
 *   AGENT_OIDC_CLIENT_ID     (already used by realm.json)
 *   AGENT_OIDC_CLIENT_SECRET (already used by realm.json)
 *   SESSION_SECRET           32+ random chars for cookie encryption
 *   NODE_EXTRA_CA_CERTS      /certs/tls.crt, so server-side calls trust the self-signed cert
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export function oidcConfig() {
  const issuer = required("OIDC_ISSUER").replace(/\/$/, "");
  const appUrl = required("APP_PUBLIC_URL").replace(/\/$/, "");
  return {
    issuer,
    clientId: required("AGENT_OIDC_CLIENT_ID"),
    clientSecret: required("AGENT_OIDC_CLIENT_SECRET"),
    redirectUri: `${appUrl}/api/auth/callback/keycloak`,
    authEndpoint: `${issuer}/protocol/openid-connect/auth`,
    tokenEndpoint: `${issuer}/protocol/openid-connect/token`,
    jwksUrl: `${issuer}/protocol/openid-connect/certs`,
  };
}

export type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

export async function requestToken(params: Record<string, string>): Promise<TokenResponse> {
  const cfg = oidcConfig();
  const res = await fetch(cfg.tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.clientSecret, ...params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`token endpoint returned ${res.status}`);
  const body = (await res.json()) as Partial<TokenResponse>;
  if (!body.access_token || typeof body.expires_in !== "number") {
    throw new Error("token response is missing fields");
  }
  return body as TokenResponse;
}

/** Verify the access token's signature, issuer and expiry against the realm JWKS. */
export async function buildSession(tok: TokenResponse, fallbackRefreshToken?: string): Promise<Session> {
  const cfg = oidcConfig();
  const claims = await verifyJwt(tok.access_token, cfg.issuer, cfg.jwksUrl, undefined);
  if (typeof claims.sub !== "string") throw new Error("access token has no sub claim");
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  return {
    at: tok.access_token,
    rt: tok.refresh_token ?? fallbackRefreshToken,
    exp: Math.floor(Date.now() / 1000) + tok.expires_in,
    sub: claims.sub,
    username: str(claims.preferred_username),
    name: str(claims.name),
    email: str(claims.email),
  };
}

/** Server components: read the portal session cookie. Caller checks `exp`. */
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  return unseal<Session>(jar.get(SESSION_COOKIE)?.value);
}

/** Route handlers: a 302 with Set-Cookie headers. */
export function redirectWith(location: string, setCookies: string[]): Response {
  const headers = new Headers({ Location: location });
  for (const c of setCookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}
