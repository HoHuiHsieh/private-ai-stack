import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { ncbiServer } from "../../../../lib/mcp/servers/ncbi";

/** MCP server "ncbi" (PubMed search): POST /api/mcp/ncbi. */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, ncbiServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
