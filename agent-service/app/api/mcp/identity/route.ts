import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { identityServer } from "../../../../lib/mcp/servers/identity";

/** MCP server "identity": POST /api/mcp/identity (JSON-RPC 2.0, Streamable HTTP). */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, identityServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
