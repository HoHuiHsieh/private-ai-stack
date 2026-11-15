import type { McpContext, McpServerDef, McpTool } from "../server";
import { ownerOf } from "../owner";
import { elicitForm } from "../ui";
import { API_KEY_SECRET, ENDPOINTS, OPENFDA_SERVICE, OpenFdaError, searchEndpoint, type Endpoint } from "../../openfda/client";
import { getSecretMeta, setSecret } from "../../secrets/store";

/**
 * FDA device database search (openFDA), served at /api/mcp/openfda.
 * Port of _mcp/openfda. The optional API key is entered through a secure form, never as a tool argument.
 */

type SearchDef = {
  name: string;
  endpoint: Endpoint;
  description: string;
  fields: string;
  example: string;
};

const SEARCH_DEFS: SearchDef[] = [
  {
    name: "search_adverse_events",
    endpoint: ENDPOINTS.adverseEvents,
    description: "Search FDA adverse event reports for medical devices.",
    fields:
      "device.brand_name, device.generic_name, device.manufacturer_d_name, device.device_report_product_code, " +
      "device.model_number, event_type, adverse_event_flag, date_received, date_of_event, report_number",
    example: "device.brand_name:pacemaker AND event_type:Malfunction",
  },
  {
    name: "search_classification",
    endpoint: ENDPOINTS.classification,
    description: "Query device classification information and regulatory codes.",
    fields: "product_code, device_name, device_class (1, 2, 3), medical_specialty_description, regulation_number, review_panel",
    example: "product_code:KRF",
  },
  {
    name: "search_enforcement",
    endpoint: ENDPOINTS.enforcement,
    description: "Search FDA enforcement actions and regulatory reports.",
    fields: "status, classification, product_type, recalling_firm, reason_for_recall, product_description, state, report_date",
    example: 'recalling_firm:Medtronic AND classification:"Class II"',
  },
  {
    name: "search_pma",
    endpoint: ENDPOINTS.pma,
    description: "Query Premarket Approval (PMA) decisions.",
    fields: "pma_number, applicant, trade_name, generic_name, product_code, decision_code, decision_date, advisory_committee_description",
    example: "applicant:Medtronic AND decision_code:APPR",
  },
  {
    name: "search_recall",
    endpoint: ENDPOINTS.recall,
    description: "Search device recall records.",
    fields: "recalling_firm, product_description, reason_for_recall, recall_status, product_code, event_date_initiated, k_numbers",
    example: "recall_status:Terminated",
  },
  {
    name: "search_registration_listing",
    endpoint: ENDPOINTS.registrationListing,
    description: "Query manufacturer registration and device listing data.",
    fields:
      "proprietary_name, registration.name, registration.state_code, registration.city, " +
      "registration.owner_operator.firm_name, products.product_code, k_number, pma_number",
    example: "registration.state_code:CA",
  },
  {
    name: "search_udi",
    endpoint: ENDPOINTS.udi,
    description: "Search Unique Device Identifier (UDI) records.",
    fields: "brand_name, company_name, device_description, version_or_model_number, identifiers.id, product_codes.code, gmdn_terms.name",
    example: "brand_name:pacemaker",
  },
  {
    name: "search_510k",
    endpoint: ENDPOINTS.premarket510k,
    description: "Query 510(k) premarket notification records.",
    fields: "k_number, applicant, device_name, product_code, decision_code, decision_date, openfda.device_class",
    example: "applicant:Medtronic AND device_name:catheter",
  },
];

const SYNTAX_HELP =
  "Use openFDA Elasticsearch syntax: field:value, quote phrases with spaces, combine with AND/OR, " +
  "and use ranges such as date_received:[20240101 TO 20241231].";

const KEY_FORM_MESSAGE =
  "openFDA requires an API key for every search. Enter your key (free from open.fda.gov). " +
  "It is encrypted and stored; the value is not shown back.";

/**
 * Returns null when a key is stored. Otherwise asks the user for one in the secure form,
 * stores it, and returns null. Returns a message when the search cannot run.
 */
async function ensureApiKey(ctx: McpContext): Promise<string | null> {
  if (await getSecretMeta(ownerOf(ctx), OPENFDA_SERVICE, API_KEY_SECRET)) return null;

  const outcome = await elicitForm(ctx, KEY_FORM_MESSAGE, {
    type: "object",
    properties: { apiKey: { type: "string", title: "openFDA API key", format: "password" } },
    required: ["apiKey"],
  });
  if (outcome.action === "unsupported") {
    return (
      "openFDA requires an API key, and this client cannot show the secure form. " +
      "Use a client that supports elicitation (Open WebUI), or run set_openfda_api_key there."
    );
  }
  if (outcome.action !== "accept") return "No openFDA API key was entered, so the search did not run.";

  const key = outcome.content.apiKey;
  if (typeof key !== "string" || !/^[\x21-\x7E]{1,128}$/.test(key.trim())) {
    throw new Error("The API key must be 1-128 printable characters with no spaces");
  }
  await setSecret(ownerOf(ctx), OPENFDA_SERVICE, API_KEY_SECRET, key.trim());
  return null;
}

function searchTool(def: SearchDef): McpTool {
  return {
    name: def.name,
    description:
      `${def.description} ${SYNTAX_HELP} Searchable fields: ${def.fields}. Example: ${def.example}. ` +
      "Requires an openFDA API key: if none is stored, the user is asked to enter one in a secure form.",
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Search query (1-500 characters)" },
        limit: { type: "integer", description: "Results to return, 1-1000 (default 25)" },
        skip: { type: "integer", description: "Results to skip, for pagination (default 0)" },
      },
      required: ["search"],
      additionalProperties: false,
    },
    handler: async (args, ctx) => {
      if (typeof args.search !== "string" || args.search.trim().length === 0) {
        throw new Error('"search" is required');
      }
      if (args.search.length > 500) throw new Error('"search" must be at most 500 characters');

      const limit = args.limit ?? 25;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 1000) {
        throw new Error('"limit" must be an integer from 1 to 1000');
      }
      const skip = args.skip ?? 0;
      if (typeof skip !== "number" || !Number.isInteger(skip) || skip < 0) {
        throw new Error('"skip" must be a non-negative integer');
      }

      const missingKey = await ensureApiKey(ctx);
      if (missingKey) return missingKey;

      try {
        const result = await searchEndpoint({ owner: ownerOf(ctx), endpoint: def.endpoint, search: args.search.trim(), limit, skip });
        return JSON.stringify(result, null, 2);
      } catch (err) {
        if (err instanceof OpenFdaError) throw err;
        console.error(`openfda ${def.name} failed:`, err instanceof Error ? err.message : "unknown error");
        throw new OpenFdaError("openFDA search failed. The server logs have the details.");
      }
    },
  };
}

const setApiKey: McpTool = {
  name: "set_openfda_api_key",
  description:
    "Open a secure form for the user to enter an openFDA API key. The key is encrypted and stored, and raises " +
    "openFDA's rate limits. The model never sees the value.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const outcome = await elicitForm(ctx, "Enter your openFDA API key. It is encrypted and stored; the value is not shown back.", {
      type: "object",
      properties: { apiKey: { type: "string", title: "openFDA API key", format: "password" } },
      required: ["apiKey"],
    });
    if (outcome.action === "unsupported") {
      return "This client cannot show the secure form. Use a client that supports elicitation (Open WebUI) to set the openFDA API key.";
    }
    if (outcome.action !== "accept") return "API key update cancelled. Nothing was stored.";

    const key = outcome.content.apiKey;
    if (typeof key !== "string" || !/^[\x21-\x7E]{1,128}$/.test(key.trim())) {
      throw new Error("The API key must be 1-128 printable characters with no spaces");
    }
    await setSecret(ownerOf(ctx), OPENFDA_SERVICE, API_KEY_SECRET, key.trim());
    return "The openFDA API key was stored. The value was not shown.";
  },
};

const apiKeyStatus: McpTool = {
  name: "get_openfda_api_key_status",
  description: "Report whether an openFDA API key is stored, and when it was last changed. Never returns the key.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  handler: async (_args, ctx) => {
    const meta = await getSecretMeta(ownerOf(ctx), OPENFDA_SERVICE, API_KEY_SECRET);
    if (!meta) return JSON.stringify({ configured: false }, null, 2);
    return JSON.stringify({ configured: true, scope: meta.scope, updatedAt: meta.updatedAt, updatedBy: meta.updatedBy }, null, 2);
  },
};

export const openfdaServer: McpServerDef = {
  name: "openfda",
  version: "0.1.0",
  tools: [...SEARCH_DEFS.map(searchTool), setApiKey, apiKeyStatus],
};
