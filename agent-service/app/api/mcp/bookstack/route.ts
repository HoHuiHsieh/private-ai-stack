import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { bookstackServer } from "../../../../lib/mcp/servers/bookstack";

/** MCP server "bookstack" (BookStack wiki access): POST /api/mcp/bookstack. */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, bookstackServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
