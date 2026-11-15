import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { openfdaServer } from "../../../../lib/mcp/servers/openfda";

/** MCP server "openfda" (FDA device database): POST /api/mcp/openfda. */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, openfdaServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
