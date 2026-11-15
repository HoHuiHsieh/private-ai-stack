import { getSecret } from "../secrets/store";

/**
 * Client for the TIPO GPSS patent search API (port of _mcp/tipo/api_client.py search path).
 *
 * User codes are read from the encrypted secrets table (service "gpss-api", name "user_codes").
 * Codes are never put in error messages, and the request URL (which contains the code) is never logged.
 *
 * Env (names only, optional):
 *   GPSS_API_BASE_URL          default https://tiponet.tipo.gov.tw/gpss1/gpsskmc/gpss_api
 *   GPSS_API_TIMEOUT_SECONDS   default 30
 */

export const GPSS_SERVICE = "gpss-api";
export const USER_CODES_SECRET = "user_codes";

const DEFAULT_BASE_URL = "https://tiponet.tipo.gov.tw/gpss1/gpsskmc/gpss_api";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)";

/** Error text here is safe to return to the model. */
export class GpssError extends Error {}

export const SEARCH_FIELDS = ["patDB", "patAG", "patTY", "PN", "AN", "AD", "ID", "AX", "IV", "IC", "TI", "AB"] as const;
export type SearchField = (typeof SEARCH_FIELDS)[number];
export type GpssSearchParams = Partial<Record<SearchField, string>> & { expQty?: number; expSkip?: number };

export type PatentSummary = {
  publicationNumber: string;
  title: string | null;
  abstract: string | null;
  database: string;
  type: string;
  ipc: unknown;
  cpc: unknown;
  applicants: unknown;
  inventors: unknown;
  agents: unknown;
};

export type SearchResult = { total: number; patents: PatentSummary[] };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Splits, trims and validates a comma-separated list of user codes. */
export function parseUserCodes(raw: unknown): string[] {
  if (typeof raw !== "string") throw new GpssError("userCodes must be a text value");
  const codes = [...new Set(raw.split(",").map((c) => c.trim()).filter(Boolean))];
  if (codes.length === 0) throw new GpssError("Enter at least one user code");
  if (codes.length > 20) throw new GpssError("At most 20 user codes can be stored");
  for (const code of codes) {
    if (!/^[\x21-\x7E]{1,128}$/.test(code)) {
      throw new GpssError("User codes must be 1-128 printable characters with no spaces");
    }
  }
  return codes;
}

export async function loadUserCodes(owner: string): Promise<string[]> {
  const raw = await getSecret(owner, GPSS_SERVICE, USER_CODES_SECRET);
  if (!raw) throw new GpssError("GPSS user codes are not set. Run set_gpss_credentials first.");
  return raw.split(",");
}

function firstString(v: unknown): string | null {
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v.length > 0) return firstString(v[0]);
  if (isObj(v)) return firstString(v.title ?? v["english-title"] ?? v["#text"]);
  return null;
}

function abstractText(v: unknown): string | null {
  if (typeof v === "string") return v;
  if (isObj(v) && "p" in v) return abstractText(v.p);
  if (Array.isArray(v)) {
    const parts = v.map((p) => abstractText(p)).filter((p): p is string => Boolean(p));
    return parts.length ? parts.join(" ") : null;
  }
  return null;
}

function toSummary(item: Obj): PatentSummary {
  const ref = isObj(item["publication-reference"]) ? item["publication-reference"] : {};
  return {
    publicationNumber: String(ref["doc-number"] ?? ""),
    title: firstString(item["patent-title"]),
    abstract: abstractText(item.abstract),
    database: String(item["@database"] ?? ""),
    type: String(item["@type"] ?? ""),
    ipc: item.IPC ?? [],
    cpc: item.CPC ?? [],
    applicants: item.IN ?? null,
    inventors: item.inv ?? null,
    agents: item.agent ?? null,
  };
}

function parseResult(data: unknown): SearchResult {
  const api = isObj(data) && isObj(data["gpss-API"]) ? data["gpss-API"] : isObj(data) ? data : {};
  if (api.status === "fail") {
    throw new GpssError(`GPSS reported an error: ${String(api.message ?? "unknown error")}`);
  }
  const patent = isObj(api.patent) ? api.patent : {};
  const list = Array.isArray(patent.patentcontent)
    ? patent.patentcontent
    : isObj(patent.patentcontent)
      ? [patent.patentcontent]
      : [];
  const patents = list.filter(isObj).map(toSummary);
  return { total: Number(api["total-rec"] ?? patents.length) || 0, patents };
}

async function callOnce(baseUrl: string, userCode: string, params: GpssSearchParams, timeoutMs: number): Promise<unknown> {
  const url = new URL(baseUrl);
  url.searchParams.set("userCode", userCode);
  for (const field of SEARCH_FIELDS) {
    const value = params[field];
    if (value) url.searchParams.set(field, value);
  }
  if (params.expQty) url.searchParams.set("expQty", String(params.expQty));
  if (params.expSkip) url.searchParams.set("expSkip", String(params.expSkip));
  url.searchParams.set("expFmt", "json");

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json, text/plain, */*" },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    // Do not include the error object: it can contain the request URL, which holds the user code.
    throw new GpssError("GPSS request failed (network error or timeout)");
  }
  if (!res.ok) throw new GpssError(`GPSS request failed with HTTP ${res.status}`);

  const text = await res.text();
  if (!text.trim()) throw new GpssError("GPSS returned an empty response");
  const lowered = text.toLowerCase();
  if (lowered.includes("usercode expired")) return { __expired: true };
  // Phrase match only: "ip" alone would also match ordinary patent text.
  if (lowered.includes("ip address") && lowered.includes("blocked")) {
    throw new GpssError("The server's IP address is blocked by TIPO");
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new GpssError("GPSS returned a non-JSON response (XML responses are not supported yet)");
  }
}

/**
 * Search patents. Tries each stored user code in turn, skipping expired ones.
 * Throws GpssError with a message that is safe to show.
 */
export async function searchPatents(params: GpssSearchParams, owner: string): Promise<SearchResult> {
  const codes = await loadUserCodes(owner);
  const baseUrl = process.env.GPSS_API_BASE_URL || DEFAULT_BASE_URL;
  const timeoutMs = (Number(process.env.GPSS_API_TIMEOUT_SECONDS) || 30) * 1000;

  for (const code of codes) {
    const data = await callOnce(baseUrl, code, params, timeoutMs);
    if (isObj(data) && data.__expired === true) continue;
    return parseResult(data);
  }
  throw new GpssError(
    "All stored GPSS user codes have expired. Replace them with set_gpss_credentials.",
  );
}
