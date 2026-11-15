import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { doclingServer } from "../../../../lib/mcp/servers/docling";

/** MCP server "docling": POST /api/mcp/docling (JSON-RPC 2.0, Streamable HTTP). */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, doclingServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
