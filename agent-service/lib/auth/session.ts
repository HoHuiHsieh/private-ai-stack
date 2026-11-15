import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Stateless, encrypted cookies (AES-256-GCM). Nothing is stored server-side,
 * so any agent-service replica can read any session.
 *
 * Requires SESSION_SECRET (32+ chars) in the env files.
 */

export const SESSION_COOKIE = "portal_session";
export const TX_COOKIE = "portal_oidc_tx";
export const SESSION_MAX_AGE_S = 8 * 60 * 60;
export const TX_MAX_AGE_S = 10 * 60;

export type Session = {
  at: string; // Keycloak access token (used for expiry; sent to MCP endpoints later)
  rt?: string; // refresh token
  exp: number; // access token expiry, unix seconds
  sub: string;
  username?: string;
  name?: string;
  email?: string;
};

export type LoginTx = { state: string; verifier: string; next: string };

const ALG = "aes-256-gcm";

function key(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters)");
  return createHash("sha256").update(secret).digest();
}

export function seal(payload: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALG, key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

export function unseal<T>(value: string | undefined): T | null {
  if (!value) return null;
  try {
    const buf = Buffer.from(value, "base64url");
    const decipher = createDecipheriv(ALG, key(), buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]);
    return JSON.parse(plain.toString("utf8")) as T;
  } catch {
    return null; // tampered, wrong key, or malformed
  }
}

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

const COOKIE_ATTRS = "Path=/; HttpOnly; Secure; SameSite=Lax";

export function setCookie(name: string, value: string, maxAge: number): string {
  return `${name}=${value}; ${COOKIE_ATTRS}; Max-Age=${maxAge}`;
}

export function clearCookie(name: string): string {
  return `${name}=; ${COOKIE_ATTRS}; Max-Age=0`;
}

/** Only allow same-site relative paths as post-login redirect targets. */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/portal";
  return raw;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}
