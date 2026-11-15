import type { McpServerDef } from "../server";
import { openWebUIEvents } from "../openwebui";

/** Example MCP server "time": echo and server_time. Served at /api/mcp/time. */
export const timeServer: McpServerDef = {
  name: "time",
  version: "0.1.0",
  tools: [
    {
      name: "echo",
      description: "Return the message unchanged.",
      inputSchema: {
        type: "object",
        properties: { message: { type: "string", description: "Text to echo back" } },
        required: ["message"],
        additionalProperties: false,
      },
      handler: async (args) => {
        if (typeof args.message !== "string") throw new Error('"message" must be a string');
        return args.message;
      },
    },
    {
      name: "server_time",
      description: "Return the current server time, optionally formatted for an IANA timezone.",
      inputSchema: {
        type: "object",
        properties: {
          timezone: { type: "string", description: "IANA timezone, e.g. Asia/Taipei (default UTC)" },
        },
        additionalProperties: false,
      },
      handler: async (args, ctx) => {
        // Open WebUI UI events (no-op when the chat/message ids aren't forwarded).
        const ui = openWebUIEvents(ctx);
        const timeZone = typeof args.timezone === "string" ? args.timezone : "UTC";
        await ui.status(`Reading server clock (${timeZone})`);
        try {
          const formatted = new Intl.DateTimeFormat("en-GB", {
            dateStyle: "full",
            timeStyle: "long",
            timeZone,
          }).format(new Date());
          await ui.status("Clock read", true);
          return `${formatted} (${timeZone})`;
        } catch {
          await ui.status("Unknown timezone", true);
          throw new Error(`Unknown timezone "${timeZone}"`);
        }
      },
    },
  ],
};
