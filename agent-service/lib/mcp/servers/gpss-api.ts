import type { McpContext, McpServerDef, McpTool } from "../server";
import { ownerOf } from "../owner";
import { elicitForm } from "../ui";
import { GPSS_SERVICE, GpssError, parseUserCodes, searchPatents, USER_CODES_SECRET, type GpssSearchParams } from "../../gpss/client";
import { deleteSecret, getSecretMeta, setSecret } from "../../secrets/store";

/**
 * TIPO GPSS patent search, served at /api/mcp/gpss-api.
 *
 * Secrets are never accepted as tool arguments, because arguments end up in the
 * chat transcript. The user enters them in a form (elicitation) that the client
 * renders. Set and delete need a client that supports elicitation.
 */

const UNSUPPORTED_FORM =
  "This client cannot show the secure form. Use a client that supports elicitation (Open WebUI) to change GPSS credentials.";

const setCredentials: McpTool = {
  name: "set_gpss_credentials",
  description:
    "Open a secure form for the user to enter TIPO GPSS user codes. Codes are encrypted and stored. " +
    "The model never sees the values. Call this when search_patents fails because no codes are set or they expired.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const outcome = await elicitForm(
      ctx,
      "Enter your TIPO GPSS user codes (comma-separated). They are encrypted and stored; the values are not shown back.",
      {
        type: "object",
        properties: {
          userCodes: {
            type: "string",
            title: "GPSS user codes",
            description: "One or more codes, separated by commas",
            format: "password",
          },
        },
        required: ["userCodes"],
      },
    );
    if (outcome.action === "unsupported") return UNSUPPORTED_FORM;
    if (outcome.action !== "accept") return "Credential update cancelled. Nothing was stored.";

    const codes = parseUserCodes(outcome.content.userCodes);
    await setSecret(ownerOf(ctx), GPSS_SERVICE, USER_CODES_SECRET, codes.join(","));
    return `Stored ${codes.length} GPSS user code(s). The values are encrypted and were not shown.`;
  },
};

const credentialStatus: McpTool = {
  name: "get_gpss_credential_status",
  description: "Report whether GPSS user codes are stored, and when they were last changed. Never returns the codes.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const meta = await getSecretMeta(ownerOf(ctx), GPSS_SERVICE, USER_CODES_SECRET);
    if (!meta) return JSON.stringify({ configured: false }, null, 2);
    return JSON.stringify({ configured: true, scope: meta.scope, updatedAt: meta.updatedAt, updatedBy: meta.updatedBy }, null, 2);
  },
};

const deleteCredentials: McpTool = {
  name: "delete_gpss_credentials",
  description: "Delete the stored GPSS user codes after the user confirms in a secure form.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const outcome = await elicitForm(ctx, "Delete the stored GPSS user codes? Search will stop working until new codes are set.", {
      type: "object",
      properties: { confirm: { type: "boolean", title: "Yes, delete the stored codes", default: false } },
      required: ["confirm"],
    });
    if (outcome.action === "unsupported") return UNSUPPORTED_FORM;
    if (outcome.action !== "accept" || outcome.content.confirm !== true) return "Deletion cancelled. Nothing was changed.";

    const deleted = await deleteSecret(ownerOf(ctx), GPSS_SERVICE, USER_CODES_SECRET);
    return deleted ? "Stored GPSS user codes were deleted." : "No GPSS user codes were stored.";
  },
};

const SEARCH_TEXT_FIELDS = ["patDB", "patAG", "patTY", "PN", "AN", "AD", "ID", "AX", "IV", "IC", "TI", "AB"] as const;
const CONDITION_FIELDS = ["PN", "AN", "AD", "ID", "AX", "IV", "IC", "TI", "AB"] as const;

const searchPatentsTool: McpTool = {
  name: "search_patents",
  description:
    "Search Taiwan and international patents in TIPO GPSS (databases: TWA, USA, JPA, EPA, CNB). " +
    "At least one condition field is required: PN, AN, AD, ID, AX, IV, IC, TI, or AB. " +
    "Field codes: TI title, AB abstract, IC IPC class, AX applicant, IV inventor, PN publication number, AN application number, " +
    "AD application date (YYYYMMDD:YYYYMMDD), ID publication date. AND/OR/NOT operators are supported in text fields.",
  inputSchema: {
    type: "object",
    properties: {
      patDB: { type: "string", description: "Databases, comma-separated: TWA, USA, JPA, EPA, CNB" },
      patAG: { type: "string", description: "Case type: A=publication, B=grant" },
      patTY: { type: "string", description: "Patent type: I=invention, M=utility model, D=design" },
      PN: { type: "string", description: "Publication/grant number, e.g. US202000333A1" },
      AN: { type: "string", description: "Application number" },
      AD: { type: "string", description: "Application date range, e.g. 20200101:20201231" },
      ID: { type: "string", description: "Publication/grant date or range, e.g. 2021:2022" },
      AX: { type: "string", description: "Applicant name" },
      IV: { type: "string", description: "Inventor name" },
      IC: { type: "string", description: "IPC classification" },
      TI: { type: "string", description: "Title keywords" },
      AB: { type: "string", description: "Abstract keywords" },
      expQty: { type: "integer", description: "Maximum results, 1-10000 (default 20)" },
      expSkip: { type: "integer", description: "Results to skip, for pagination" },
    },
    additionalProperties: false,
  },
  handler: async (args, ctx) => {
    const params: GpssSearchParams = {};
    for (const field of SEARCH_TEXT_FIELDS) {
      const value = args[field];
      if (value === undefined) continue;
      if (typeof value !== "string") throw new Error(`"${field}" must be a string`);
      if (value.trim()) params[field] = value.trim();
    }
    if (!CONDITION_FIELDS.some((f) => params[f])) {
      throw new Error("Provide at least one condition field: PN, AN, AD, ID, AX, IV, IC, TI, or AB");
    }

    const qty = args.expQty ?? 20;
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > 10000) {
      throw new Error('"expQty" must be an integer from 1 to 10000');
    }
    params.expQty = qty;

    const skip = args.expSkip ?? 0;
    if (typeof skip !== "number" || !Number.isInteger(skip) || skip < 0) {
      throw new Error('"expSkip" must be a non-negative integer');
    }
    if (skip) params.expSkip = skip;

    try {
      const result = await searchPatents(params, ownerOf(ctx));
      return JSON.stringify(result, null, 2);
    } catch (err) {
      if (err instanceof GpssError) throw err;
      // Internal failures (database, decryption, missing key). Log the cause server-side only.
      console.error("gpss-api search failed:", err instanceof Error ? err.message : "unknown error");
      throw new GpssError("GPSS search failed. The server logs have the details.");
    }
  },
};

export const gpssApiServer: McpServerDef = {
  name: "gpss-api",
  version: "0.1.0",
  tools: [searchPatentsTool, setCredentials, credentialStatus, deleteCredentials],
};
