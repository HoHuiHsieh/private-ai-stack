import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { timeServer } from "../../../../lib/mcp/servers/time";

/** MCP server "time": POST /api/mcp/time (JSON-RPC 2.0, Streamable HTTP). */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, timeServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
