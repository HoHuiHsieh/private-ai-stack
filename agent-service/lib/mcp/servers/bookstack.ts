import type { McpServerDef, McpTool } from "../server";
import { ownerOf } from "../owner";
import { elicitForm } from "../ui";
import { BOOKSTACK_ENDPOINTS, type BookstackEndpoint } from "../../bookstack/endpoints";
import {
  BOOKSTACK_SERVICE,
  BookstackError,
  TOKEN_ID_SECRET,
  TOKEN_SECRET_SECRET,
  apiRequest,
  callEndpoint,
} from "../../bookstack/client";
import { deleteSecret, getSecretMeta, setSecret } from "../../secrets/store";

/**
 * BookStack wiki access, served at /api/mcp/bookstack. Covers the BookStack REST API as listed in the
 * reference service (books, chapters, pages, shelves, attachments, comments, search, tags, content
 * permissions, images, recycle bin, roles, users, audit log). Each user stores their own API token.
 * The token is entered through a secure form, never as a tool argument, and the model never sees its value.
 */

const MAX_OUTPUT_CHARS = 50000;
const TOKEN_PART = /^[A-Za-z0-9]{1,128}$/;

function wrapErrors<T>(run: () => Promise<T>, action: string): Promise<T> {
  return run().catch((err: unknown) => {
    if (err instanceof BookstackError) throw err;
    console.error(`bookstack ${action} failed:`, err instanceof Error ? err.message : "unknown error");
    throw new BookstackError(`BookStack ${action} failed. The server logs have the details.`);
  });
}

function clip(text: string): string {
  return text.length > MAX_OUTPUT_CHARS
    ? text.slice(0, MAX_OUTPUT_CHARS) + `\n... (truncated at ${MAX_OUTPUT_CHARS} characters)`
    : text;
}

/** Checks the reference handlers apply before the call (BookStack would reject these too, with less detail). */
function validateArgs(name: string, args: Record<string, unknown>): void {
  if (name === "create_page") {
    if (args.book_id == null && args.chapter_id == null) {
      throw new Error("Either book_id or chapter_id is required");
    }
    if (args.markdown != null && args.html != null) {
      throw new Error("Provide markdown or html, not both");
    }
  }
}

function toTool(endpoint: BookstackEndpoint): McpTool {
  return {
    name: endpoint.name,
    description: endpoint.description,
    inputSchema: { type: "object", ...endpoint.inputSchema } as McpTool["inputSchema"],
    handler: async (args, ctx) => {
      validateArgs(endpoint.name, args);
      const result = await wrapErrors(
        () => callEndpoint(ownerOf(ctx), endpoint, args),
        `${endpoint.name} request`,
      );
      return clip(JSON.stringify(result, null, 2));
    },
  };
}

const setTokenTool: McpTool = {
  name: "set_bookstack_token",
  description:
    "Open a secure form for the user to enter their BookStack API token ID and secret (created in BookStack under " +
    "My Account > API Tokens). The token is checked against BookStack, then encrypted and stored. The model never sees the values.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const outcome = await elicitForm(
      ctx,
      "Enter your BookStack API token. It is checked, then encrypted and stored; the values are not shown back.",
      {
        type: "object",
        properties: {
          tokenId: { type: "string", title: "Token ID" },
          tokenSecret: { type: "string", title: "Token secret", format: "password" },
        },
        required: ["tokenId", "tokenSecret"],
      },
    );
    if (outcome.action === "unsupported") {
      return "This client cannot show the secure form. Use a client that supports elicitation (Open WebUI) to set the BookStack token.";
    }
    if (outcome.action !== "accept") return "BookStack token update cancelled. Nothing was stored.";

    const id = outcome.content.tokenId;
    const secret = outcome.content.tokenSecret;
    if (typeof id !== "string" || !TOKEN_PART.test(id.trim())) {
      throw new Error("The token ID must be 1-128 letters or digits with no spaces");
    }
    if (typeof secret !== "string" || !TOKEN_PART.test(secret.trim())) {
      throw new Error("The token secret must be 1-128 letters or digits with no spaces");
    }
    const token = { id: id.trim(), secret: secret.trim() };

    // Verify before storing, so a wrong token never replaces a working one.
    await wrapErrors(() => apiRequest(token, "api/system"), "token check");

    const owner = ownerOf(ctx);
    await setSecret(owner, BOOKSTACK_SERVICE, TOKEN_ID_SECRET, token.id);
    await setSecret(owner, BOOKSTACK_SERVICE, TOKEN_SECRET_SECRET, token.secret);
    return "The BookStack API token was checked and stored. The values were not shown.";
  },
};

const tokenStatusTool: McpTool = {
  name: "get_bookstack_token_status",
  description: "Report whether a BookStack API token is stored for the user, and when it was last changed. Never returns the token.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const meta = await getSecretMeta(ownerOf(ctx), BOOKSTACK_SERVICE, TOKEN_SECRET_SECRET);
    if (!meta) return JSON.stringify({ configured: false }, null, 2);
    return JSON.stringify({ configured: true, updatedAt: meta.updatedAt }, null, 2);
  },
};

const deleteTokenTool: McpTool = {
  name: "delete_bookstack_token",
  description: "Delete the BookStack API token stored for the user.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const owner = ownerOf(ctx);
    const a = await deleteSecret(owner, BOOKSTACK_SERVICE, TOKEN_ID_SECRET);
    const b = await deleteSecret(owner, BOOKSTACK_SERVICE, TOKEN_SECRET_SECRET);
    return a || b ? "The BookStack API token was deleted." : "No BookStack API token was stored.";
  },
};

export const bookstackServer: McpServerDef = {
  name: "bookstack",
  version: "0.2.0",
  tools: [setTokenTool, tokenStatusTool, deleteTokenTool, ...BOOKSTACK_ENDPOINTS.map(toTool)],
};
