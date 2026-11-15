import { createThrottle } from "../http/throttle";
import { getSecret } from "../secrets/store";

/**
 * openFDA device API client (port of _mcp/openfda/api_client.py), stateless.
 *
 * The optional API key is stored encrypted (service "openfda", name "api_key") and raises
 * openFDA's rate limits. It is passed as a query parameter, so it never appears in error messages.
 *
 * Env (names only, optional):
 *   OPENFDA_API_BASE_URL          default https://api.fda.gov/
 *   OPENFDA_TIMEOUT_SECONDS       default 30
 *   OPENFDA_MAX_RETRIES           default 3
 *   OPENFDA_RETRY_BACKOFF_SECONDS default 1
 *   OPENFDA_RATE_LIMIT_PER_SECOND default 1
 */

export const OPENFDA_SERVICE = "openfda";
export const API_KEY_SECRET = "api_key";

const DEFAULT_BASE_URL = "https://api.fda.gov/";
const USER_AGENT = "agent-service/0.1 (openfda-mcp)";

export const ENDPOINTS = {
  adverseEvents: "/device/event.json",
  classification: "/device/classification.json",
  enforcement: "/device/enforcement.json",
  pma: "/device/pma.json",
  recall: "/device/recall.json",
  registrationListing: "/device/registrationlisting.json",
  udi: "/device/udi.json",
  premarket510k: "/device/510k.json",
} as const;

export type Endpoint = (typeof ENDPOINTS)[keyof typeof ENDPOINTS];

/** Error text here is safe to return to the model. */
export class OpenFdaError extends Error {}

type Settings = {
  baseUrl: string;
  timeoutMs: number;
  maxRetries: number;
  backoffMs: number;
  minIntervalMs: number;
  apiKey: string | null;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const waitForSlot = createThrottle();

async function loadSettings(owner: string): Promise<Settings> {
  const rate = Number(process.env.OPENFDA_RATE_LIMIT_PER_SECOND) || 1;
  const retries = Number(process.env.OPENFDA_MAX_RETRIES);
  return {
    baseUrl: (process.env.OPENFDA_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, ""),
    timeoutMs: (Number(process.env.OPENFDA_TIMEOUT_SECONDS) || 30) * 1000,
    maxRetries: retries >= 0 && Number.isFinite(retries) ? retries : 3,
    backoffMs: (Number(process.env.OPENFDA_RETRY_BACKOFF_SECONDS) || 1) * 1000,
    minIntervalMs: 1000 / rate,
    apiKey: await getSecret(owner, OPENFDA_SERVICE, API_KEY_SECRET),
  };
}

/** Safe excerpt of openFDA's error message. The body never contains the API key. */
function errorDetail(body: string): string {
  try {
    const message = (JSON.parse(body) as { error?: { message?: unknown } }).error?.message;
    return typeof message === "string" ? `: ${message.slice(0, 300)}` : "";
  } catch {
    return "";
  }
}

function isNoMatch(body: string): boolean {
  try {
    return (JSON.parse(body) as { error?: { code?: unknown } }).error?.code === "NOT_FOUND";
  } catch {
    return false;
  }
}

/** GET with retries for 429, 5xx, and transport failures. Returns the response body text. */
async function get(url: string, s: Settings): Promise<{ ok: boolean; status: number; body: string }> {
  for (let attempt = 0; attempt <= s.maxRetries; attempt++) {
    const last = attempt === s.maxRetries;
    await waitForSlot(s.minIntervalMs);

    let res: Response;
    try {
      res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": USER_AGENT },
        cache: "no-store",
        signal: AbortSignal.timeout(s.timeoutMs),
      });
    } catch {
      // Do not include the error object: it can contain the URL, which holds the API key.
      if (last) throw new OpenFdaError(`openFDA request failed after ${s.maxRetries} retries (network error or timeout)`);
      await sleep(s.backoffMs * 2 ** attempt);
      continue;
    }

    if ((res.status === 429 || res.status >= 500) && !last) {
      await sleep(s.backoffMs * 2 ** attempt);
      continue;
    }
    return { ok: res.ok, status: res.status, body: await res.text() };
  }
  throw new OpenFdaError("openFDA request failed");
}

/**
 * Search one openFDA endpoint. Returns the openFDA response ({ meta, results }).
 * "No matches found" becomes an empty result set, as in the Python client.
 */
export async function searchEndpoint(args: {
  owner: string;
  endpoint: Endpoint;
  search: string;
  limit: number;
  skip: number;
}): Promise<Record<string, unknown>> {
  const s = await loadSettings(args.owner);
  if (!s.apiKey) {
    throw new OpenFdaError("An openFDA API key is required. Enter one with set_openfda_api_key.");
  }
  // openFDA expects api_key before the other parameters.
  const params = new URLSearchParams({ api_key: s.apiKey, search: args.search, limit: String(args.limit), skip: String(args.skip) });

  const res = await get(`${s.baseUrl}${args.endpoint}?${params.toString()}`, s);
  if (res.status === 404 && isNoMatch(res.body)) {
    return { meta: { results: { skip: args.skip, limit: args.limit, total: 0 } }, results: [] };
  }
  if (!res.ok) throw new OpenFdaError(`openFDA returned status ${res.status}${errorDetail(res.body)}`);

  try {
    return JSON.parse(res.body) as Record<string, unknown>;
  } catch {
    throw new OpenFdaError("openFDA returned a response that is not valid JSON");
  }
}
