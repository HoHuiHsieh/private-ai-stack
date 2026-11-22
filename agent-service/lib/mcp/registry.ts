import type { McpServerDef } from "./server";
import { gpssApiServer } from "./servers/gpss-api";
import { ncbiServer } from "./servers/ncbi";
import { openfdaServer } from "./servers/openfda";

/**
 * Every MCP server exposed under /api/mcp/<name>. The portal lists these.
 * Add a server here when you add its route under app/api/mcp/<name>/.
 */
export const MCP_SERVERS: McpServerDef[] = [
  ncbiServer,
  openfdaServer,
  gpssApiServer,
];

export function mcpPath(server: McpServerDef): string {
  return `/api/mcp/${server.name}`;
}
