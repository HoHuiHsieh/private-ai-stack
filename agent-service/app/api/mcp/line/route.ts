import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { lineServer } from "../../../../lib/mcp/servers/line";

/** MCP server "line" (LINE bridge checks): POST /api/mcp/line. */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, lineServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
