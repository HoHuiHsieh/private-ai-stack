import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { gpssApiServer } from "../../../../lib/mcp/servers/gpss-api";

/** MCP server "gpss-api" (TIPO patent search): POST /api/mcp/gpss-api. */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, gpssApiServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
