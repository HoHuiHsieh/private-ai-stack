/**
 * OAuth protected-resource metadata (RFC 9728) for an MCP server.
 * GET /api/mcp/<name>/protected-resource names the resource and the Keycloak realm
 * (authorization server) that issues its tokens. Open WebUI reads this from the
 * WWW-Authenticate challenge on a 401 and starts the OAuth flow.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NAME_PATTERN = /^[a-z0-9-]+$/;

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }): Promise<Response> {
  const { name } = await params;
  if (!NAME_PATTERN.test(name)) return Response.json({ error: "not found" }, { status: 404 });

  const base = process.env.APP_PUBLIC_URL?.replace(/\/$/, "");
  const issuer = process.env.OIDC_ISSUER;
  if (!base || !issuer) {
    return Response.json({ error: "protected resource metadata is not configured" }, { status: 500 });
  }

  return Response.json(
    {
      resource: `${base}/api/mcp/${name}`,
      authorization_servers: [issuer],
      bearer_methods_supported: ["header"],
      resource_name: `agent-service MCP: ${name}`,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
