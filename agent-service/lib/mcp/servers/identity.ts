import type { McpServerDef } from "../server";

/** Example MCP server "identity": whoami from the verified token. Served at /api/mcp/identity. */
export const identityServer: McpServerDef = {
  name: "identity",
  version: "0.1.0",
  tools: [
    {
      name: "whoami",
      description: "Return identity details from the caller's verified access token.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      handler: async (_args, ctx) => {
        const { sub, preferred_username, email } = ctx.claims;
        return JSON.stringify({ sub, username: preferred_username, email }, null, 2);
      },
    },
  ],
};
