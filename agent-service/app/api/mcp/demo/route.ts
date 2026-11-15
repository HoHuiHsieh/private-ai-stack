import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { demoServer } from "../../../../lib/mcp/servers/demo";

/** MCP server "demo": POST /api/mcp/demo (MCP Apps and elicitation examples). */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, demoServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
