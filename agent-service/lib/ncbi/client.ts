import { createThrottle } from "../http/throttle";
import { getSecret } from "../secrets/store";
import { parsePubmedXml, type Paper } from "./parser";

/**
 * NCBI E-utilities client (port of _mcp/ncbi/api_client.py), stateless.
 *
 * The optional API key is stored encrypted (service "ncbi", name "api_key") and raises
 * NCBI's rate limit from 3 to 10 requests per second. It is never put in error messages.
 * The optional contact email is stored per user (service "ncbi", name "contact_email"), entered
 * through the set_ncbi_contact_email form. NCBI asks clients to send one; it is not needed to search.
 *
 * Env (names only, optional):
 *   NCBI_TOOL_NAME         default "agent-service"
 *   NCBI_API_BASE_URL      default https://eutils.ncbi.nlm.nih.gov/entrez/eutils
 *   NCBI_TIMEOUT_SECONDS   default 30
 *   NCBI_MAX_RETRIES       default 3
 */

export const NCBI_SERVICE = "ncbi";
export const API_KEY_SECRET = "api_key";
export const CONTACT_EMAIL_SECRET = "contact_email";

const DEFAULT_BASE_URL = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
const SORT_PARAM = { relevance: "relevance", publication_date: "pub_date" } as const;

/** Error text here is safe to return to the model. */
export class NcbiError extends Error {}

export type SearchResult = {
  hitCount: number;
  pageSize: number;
  query: string;
  results: Paper[];
};

type Settings = {
  baseUrl: string;
  email: string | null;
  tool: string;
  timeoutMs: number;
  maxRetries: number;
  apiKey: string | null;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// One throttle for all requests in this process, so concurrent tool calls share the rate limit.
const waitForSlot = createThrottle();

async function loadSettings(owner: string): Promise<Settings> {
  return {
    baseUrl: (process.env.NCBI_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, ""),
    email: await getSecret(owner, NCBI_SERVICE, CONTACT_EMAIL_SECRET),
    tool: process.env.NCBI_TOOL_NAME || "agent-service",
    timeoutMs: (Number(process.env.NCBI_TIMEOUT_SECONDS) || 30) * 1000,
    maxRetries: Number(process.env.NCBI_MAX_RETRIES) >= 0 ? Number(process.env.NCBI_MAX_RETRIES) : 3,
    apiKey: await getSecret(owner, NCBI_SERVICE, API_KEY_SECRET),
  };
}

function retryAfterMs(res: Response): number {
  const seconds = Number(res.headers.get("Retry-After"));
  return (Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 60) : 5) * 1000;
}

/** GET an E-utilities endpoint, retrying 429, 5xx, and transport failures with backoff. */
async function get(endpoint: string, params: Record<string, string>, s: Settings): Promise<string> {
  const query = new URLSearchParams({ ...params, tool: s.tool });
  if (s.email) query.set("email", s.email);
  if (s.apiKey) query.set("api_key", s.apiKey);
  const url = `${s.baseUrl}/${endpoint}?${query.toString()}`;
  const minIntervalMs = s.apiKey ? 100 : 334;

  for (let attempt = 0; attempt <= s.maxRetries; attempt++) {
    const last = attempt === s.maxRetries;
    await waitForSlot(minIntervalMs);

    let res: Response;
    try {
      res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(s.timeoutMs) });
    } catch {
      // Do not include the error object: it can contain the URL, which holds the API key.
      if (last) throw new NcbiError(`NCBI request failed after ${s.maxRetries} retries (network error or timeout)`);
      await sleep(2 ** attempt * 1000);
      continue;
    }

    if (res.status === 429) {
      if (last) throw new NcbiError(`NCBI rate limit still exceeded after ${s.maxRetries} retries`);
      await sleep(retryAfterMs(res));
      continue;
    }
    if (res.status >= 500 && !last) {
      await sleep(2 ** attempt * 1000);
      continue;
    }
    if (!res.ok) throw new NcbiError(`NCBI returned status ${res.status}`);
    return res.text();
  }
  throw new NcbiError("NCBI request failed");
}

async function fetchPapers(pmids: string[], s: Settings): Promise<Map<string, Paper>> {
  const xml = await get("efetch.fcgi", { db: "pubmed", id: pmids.join(","), retmode: "xml" }, s);
  return parsePubmedXml(xml);
}

export async function searchPapers(args: {
  owner: string;
  query: string;
  maxResults: number;
  fromDate?: string;
  toDate?: string;
  sort: keyof typeof SORT_PARAM;
}): Promise<SearchResult> {
  const s = await loadSettings(args.owner);
  const params: Record<string, string> = {
    db: "pubmed",
    term: args.query,
    retmax: String(args.maxResults),
    retmode: "json",
    sort: SORT_PARAM[args.sort],
  };
  if (args.fromDate || args.toDate) {
    params.datetype = "pdat";
    params.mindate = (args.fromDate ?? "1800-01-01").replaceAll("-", "/");
    params.maxdate = (args.toDate ?? "3000-12-31").replaceAll("-", "/");
  }

  const body = await get("esearch.fcgi", params, s);
  let result: Record<string, unknown>;
  try {
    result = (JSON.parse(body) as { esearchresult: Record<string, unknown> }).esearchresult;
  } catch {
    throw new NcbiError("Invalid esearch response");
  }
  if (!result || typeof result !== "object") throw new NcbiError("Invalid esearch response");
  if (result.ERROR) throw new NcbiError(`Search failed: ${String(result.ERROR)}`);

  const hitCount = Number(result.count ?? 0) || 0;
  const pmids = Array.isArray(result.idlist) ? result.idlist.map(String) : [];
  const papers = pmids.length ? await fetchPapers(pmids, s) : new Map<string, Paper>();
  const results = pmids.filter((pmid) => papers.has(pmid)).map((pmid) => papers.get(pmid) as Paper);
  return { hitCount, pageSize: results.length, query: args.query, results };
}

export async function getPaperAbstract(pmid: string, owner: string): Promise<Paper> {
  const s = await loadSettings(owner);
  const papers = await fetchPapers([pmid], s);
  const paper = papers.get(pmid);
  if (!paper) throw new NcbiError(`Paper not found in PubMed with PMID ${pmid}`);
  return paper;
}
