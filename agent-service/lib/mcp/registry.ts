import type { McpServerDef } from "./server";
import { doclingServer } from "./servers/docling";
import { gpssApiServer } from "./servers/gpss-api";
import { lineServer } from "./servers/line";
import { ncbiServer } from "./servers/ncbi";
import { openfdaServer } from "./servers/openfda";
import { schedulerServer } from "./servers/scheduler";

/**
 * Every MCP server exposed under /api/mcp/<name>. The portal lists these.
 * Add a server here when you add its route under app/api/mcp/<name>/.
 */
export const MCP_SERVERS: McpServerDef[] = [
  ncbiServer,
  openfdaServer,
  gpssApiServer,
  doclingServer,
  lineServer,
  schedulerServer,
];

export function mcpPath(server: McpServerDef): string {
  return `/api/mcp/${server.name}`;
}
