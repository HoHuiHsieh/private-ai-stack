import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
import { schedulerServer } from "../../../../lib/mcp/servers/scheduler";

/** MCP server "scheduler" (reminders): POST /api/mcp/scheduler. */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request): Promise<Response> {
  return handleMcpPost(req, schedulerServer);
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
