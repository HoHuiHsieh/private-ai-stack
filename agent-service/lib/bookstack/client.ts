import { getSecret } from "../secrets/store";
import type { BookstackEndpoint } from "./endpoints";

/**
 * BookStack REST API client (port of _mcp_openapi/bookstack/api_client.py and handlers.py), stateless.
 *
 * Each user's BookStack API token is stored encrypted, per user, under service "bookstack":
 * token_id and token_secret. Requests authenticate with "Authorization: Token <id>:<secret>".
 * The token is never put in log lines or error messages.
 *
 * Env (names only):
 *   BOOKSTACK_BASE_URL         default http://bookstack:80 (internal network; catalog paths start with api/)
 *   BOOKSTACK_TIMEOUT_SECONDS  default 30
 */

export const BOOKSTACK_SERVICE = "bookstack";
export const TOKEN_ID_SECRET = "token_id";
export const TOKEN_SECRET_SECRET = "token_secret";

const DEFAULT_BASE_URL = "http://bookstack:80";
const DEFAULT_MAX_CHARS = 50000;

/** Error text here is safe to return to the model. */
export class BookstackError extends Error {}

export type ApiToken = { id: string; secret: string };
type Scalar = string | number | undefined;

function baseUrl(): string {
  return (process.env.BOOKSTACK_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "");
}

/** Read the user's stored token. Throws a readable error when it is missing. */
export async function loadToken(owner: string): Promise<ApiToken> {
  const id = await getSecret(owner, BOOKSTACK_SERVICE, TOKEN_ID_SECRET);
  const secret = await getSecret(owner, BOOKSTACK_SERVICE, TOKEN_SECRET_SECRET);
  if (!id || !secret) {
    throw new BookstackError("No BookStack API token is stored for you. Use set_bookstack_token first.");
  }
  return { id, secret };
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  params?: Record<string, Scalar>;
  body?: Record<string, unknown>;
  raw?: boolean;
  maxChars?: number;
};

/** One BookStack API call with the given token. Returns parsed JSON, or an export summary. */
export async function apiRequest(token: ApiToken, path: string, opts: RequestOptions = {}): Promise<unknown> {
  const url = new URL(`${baseUrl()}/${path.replace(/^\//, "")}`);
  for (const [key, value] of Object.entries(opts.params ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }
  const timeoutMs = (Number(process.env.BOOKSTACK_TIMEOUT_SECONDS) || 30) * 1000;
  const headers: Record<string, string> = {
    Authorization: `Token ${token.id}:${token.secret}`,
    Accept: opts.raw ? "*/*" : "application/json",
  };
  const init: RequestInit = { method: opts.method ?? "GET", headers, signal: AbortSignal.timeout(timeoutMs) };
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(opts.body);
  }

  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (err) {
    console.error("bookstack request failed:", err instanceof Error ? err.message : "unknown error");
    throw new BookstackError("BookStack is unreachable or timed out. The server logs have the details.");
  }

  if (res.status === 401) throw new BookstackError("BookStack rejected the API token (401). Update it with set_bookstack_token.");
  if (res.status === 403) throw new BookstackError("Permission denied for this BookStack user (403).");
  if (res.status >= 400) {
    let message: string | undefined;
    try {
      const data = (await res.json()) as { error?: { message?: string } };
      message = data.error?.message;
    } catch {
      message = undefined;
    }
    throw new BookstackError(`BookStack error ${res.status}: ${message ?? res.statusText}`);
  }

  if (opts.raw) {
    const type = res.headers.get("content-type") ?? "";
    if (type.startsWith("text/") || type.includes("json") || type.includes("markdown")) {
      const text = await res.text();
      const max = opts.maxChars ?? DEFAULT_MAX_CHARS;
      return { content_type: type, content: text.slice(0, max), truncated: text.length > max };
    }
    const size = (await res.arrayBuffer()).byteLength;
    return { content_type: type, size_bytes: size, content: null };
  }

  if (res.status === 204) return { status: "ok" };
  const text = await res.text();
  if (text.length === 0) return { status: "ok" };
  return JSON.parse(text);
}

/** Run one catalog endpoint with the caller's stored token. */
export async function callEndpoint(
  owner: string,
  endpoint: BookstackEndpoint,
  args: Record<string, unknown>,
): Promise<unknown> {
  const token = await loadToken(owner);

  const path = endpoint.path.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = args[key];
    if (value === undefined || value === null || value === "") {
      throw new BookstackError(`"${key}" is required`);
    }
    return encodeURIComponent(String(value));
  });

  const params: Record<string, Scalar> = {};
  for (const field of endpoint.query) {
    const value = args[field];
    if (value === undefined || value === null) continue;
    if (field === "filter" && typeof value === "object" && !Array.isArray(value)) {
      for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
        params[`filter[${key}]`] = String(val);
      }
    } else {
      params[field] = typeof value === "object" ? JSON.stringify(value) : String(value);
    }
  }

  let body: Record<string, unknown> | undefined;
  if (endpoint.body.length > 0) {
    body = {};
    for (const field of endpoint.body) {
      if (args[field] !== undefined && args[field] !== null) body[field] = args[field];
    }
  }

  return apiRequest(token, path, {
    method: endpoint.method,
    params,
    body,
    raw: endpoint.raw,
    maxChars: typeof args.max_chars === "number" ? args.max_chars : undefined,
  });
}
