import type { McpContext, McpServerDef, McpTool } from "../server";
import { ownerOf } from "../owner";
import { elicitForm } from "../ui";
import {
  API_KEY_SECRET,
  CONTACT_EMAIL_SECRET,
  getPaperAbstract,
  NCBI_SERVICE,
  NcbiError,
  searchPapers,
} from "../../ncbi/client";
import { getSecretMeta, setSecret } from "../../secrets/store";

/**
 * PubMed literature search via NCBI E-utilities, served at /api/mcp/ncbi.
 * Port of _mcp/ncbi. The optional API key is entered through a secure form, never as a tool argument.
 */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const searchPapersTool: McpTool = {
  name: "search_papers",
  description:
    "Search PubMed. Accepts plain keywords or PubMed syntax with field tags, e.g. 'cancer treatment' or " +
    "'smith j[Author] AND pacemaker[Title]'. Returns metadata and abstracts for up to 100 papers.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "PubMed search query (1-1000 characters)" },
      max_results: { type: "integer", description: "Maximum papers to return, 1-100 (default 25)" },
      from_date: { type: "string", description: "Earliest publication date, YYYY-MM-DD" },
      to_date: { type: "string", description: "Latest publication date, YYYY-MM-DD" },
      sort: { type: "string", description: "'relevance' (default) or 'publication_date' (most recent first)" },
    },
    required: ["query"],
    additionalProperties: false,
  },
  handler: async (args, ctx) => {
    if (typeof args.query !== "string" || args.query.trim().length === 0) {
      throw new Error('"query" is required');
    }
    if (args.query.length > 1000) throw new Error('"query" must be at most 1000 characters');

    const maxResults = args.max_results ?? 25;
    if (typeof maxResults !== "number" || !Number.isInteger(maxResults) || maxResults < 1 || maxResults > 100) {
      throw new Error('"max_results" must be an integer from 1 to 100');
    }

    for (const key of ["from_date", "to_date"] as const) {
      const value = args[key];
      if (value !== undefined && (typeof value !== "string" || !DATE.test(value))) {
        throw new Error(`"${key}" must be YYYY-MM-DD`);
      }
    }

    const sort = args.sort ?? "relevance";
    if (sort !== "relevance" && sort !== "publication_date") {
      throw new Error('"sort" must be "relevance" or "publication_date"');
    }

    try {
      const result = await searchPapers({
        owner: ownerOf(ctx),
        query: args.query,
        maxResults,
        fromDate: typeof args.from_date === "string" ? args.from_date : undefined,
        toDate: typeof args.to_date === "string" ? args.to_date : undefined,
        sort,
      });
      return JSON.stringify(result, null, 2);
    } catch (err) {
      if (err instanceof NcbiError) throw err;
      console.error("ncbi search failed:", err instanceof Error ? err.message : "unknown error");
      throw new NcbiError("PubMed search failed. The server logs have the details.");
    }
  },
};

const getPaperAbstractTool: McpTool = {
  name: "get_paper_abstract",
  description: "Get the abstract and metadata of one PubMed paper by its PMID.",
  inputSchema: {
    type: "object",
    properties: { pmid: { type: "string", description: "PubMed ID, numeric, e.g. 35641574" } },
    required: ["pmid"],
    additionalProperties: false,
  },
  handler: async (args, ctx) => {
    if (typeof args.pmid !== "string" || !/^\d{1,20}$/.test(args.pmid)) {
      throw new Error('"pmid" must be a numeric string');
    }
    try {
      return JSON.stringify(await getPaperAbstract(args.pmid, ownerOf(ctx)), null, 2);
    } catch (err) {
      if (err instanceof NcbiError) throw err;
      console.error("ncbi abstract lookup failed:", err instanceof Error ? err.message : "unknown error");
      throw new NcbiError("PubMed lookup failed. The server logs have the details.");
    }
  },
};

const setApiKey: McpTool = {
  name: "set_ncbi_api_key",
  description:
    "Open a secure form for the user to enter an NCBI API key. The key is encrypted and stored, and raises the " +
    "rate limit from 3 to 10 requests per second. The model never sees the value.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const outcome = await elicitForm(ctx, "Enter your NCBI API key. It is encrypted and stored; the value is not shown back.", {
      type: "object",
      properties: {
        apiKey: { type: "string", title: "NCBI API key", format: "password" },
      },
      required: ["apiKey"],
    });
    if (outcome.action === "unsupported") {
      return "This client cannot show the secure form. Use a client that supports elicitation (Open WebUI) to set the NCBI API key.";
    }
    if (outcome.action !== "accept") return "API key update cancelled. Nothing was stored.";

    const key = outcome.content.apiKey;
    if (typeof key !== "string" || !/^[\x21-\x7E]{1,128}$/.test(key.trim())) {
      throw new Error("The API key must be 1-128 printable characters with no spaces");
    }
    await setSecret(ownerOf(ctx), NCBI_SERVICE, API_KEY_SECRET, key.trim());
    return "The NCBI API key was stored. The value was not shown.";
  },
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const setContactEmail: McpTool = {
  name: "set_ncbi_contact_email",
  description:
    "Open a secure form for the user to enter the contact email NCBI asks API clients to send. It is optional, " +
    "is stored encrypted for this user only, and the model never sees the value.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const outcome = await elicitForm(ctx, "Enter your contact email for NCBI. It is stored for your account; the value is not shown back.", {
      type: "object",
      properties: {
        email: { type: "string", title: "Contact email", format: "email" },
      },
      required: ["email"],
    });
    if (outcome.action === "unsupported") {
      return "This client cannot show the secure form. Use a client that supports elicitation (Open WebUI) to set the NCBI contact email.";
    }
    if (outcome.action !== "accept") return "Contact email update cancelled. Nothing was stored.";

    const email = outcome.content.email;
    if (typeof email !== "string" || email.trim().length > 254 || !EMAIL.test(email.trim())) {
      throw new Error("The contact email must be a valid email address");
    }
    await setSecret(ownerOf(ctx), NCBI_SERVICE, CONTACT_EMAIL_SECRET, email.trim());
    return "The NCBI contact email was stored. The value was not shown.";
  },
};

const apiKeyStatus: McpTool = {
  name: "get_ncbi_api_key_status",
  description: "Report whether an NCBI API key is stored, and when it was last changed. Never returns the key.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const meta = await getSecretMeta(ownerOf(ctx), NCBI_SERVICE, API_KEY_SECRET);
    if (!meta) return JSON.stringify({ configured: false }, null, 2);
    return JSON.stringify({ configured: true, scope: meta.scope, updatedAt: meta.updatedAt, updatedBy: meta.updatedBy }, null, 2);
  },
};

export const ncbiServer: McpServerDef = {
  name: "ncbi",
  version: "0.1.0",
  tools: [searchPapersTool, getPaperAbstractTool, setApiKey, setContactEmail, apiKeyStatus],
};
