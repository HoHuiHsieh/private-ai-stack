---
name: implement-mcp-service
description: Add a new MCP server endpoint to agent-service (Next.js App Router). Use when asked to implement, add, or scaffold an MCP service, MCP server, or MCP tool in this repo.
---

# Implement an MCP service in agent-service

Each MCP server is one endpoint: `POST /api/mcp/<name>`. Tools live inside the server definition, not in separate endpoints. Shared logic is in `agent-service/lib/mcp/`. Servers that live in agent-service today: `ncbi`, `openfda`, `gpss-api`.

Some MCP servers run in their own service repo, with their own container and nginx location. These are `line`, `docling` (`services/docling/mcp`), and `bookstack` (`services/bookstack/mcp`). Use this skill only for a server that fits in agent-service. Step 0 decides which.

## Step 0: Choose where the server lives

- **agent-service** (this skill): the server needs only the shared pool, the Keycloak check, and HTTP calls to upstream APIs. It is served by the catch-all `location /` in `nginx/templates/default.conf.template`, which sends every path on `APP_HOST` to `agent-service:3000`. No nginx change is needed.
- **Its own service repo** (`services/<name>/`, see the `implement-service` skill): the server needs its own runtime, dependencies, or state, or it must be deployed separately. That also needs a new `location /api/mcp/<name>` block in nginx, which needs the user's approval. Stop and ask before you add one.

If the request does not say which, default to agent-service and say so in the report.

## Files involved

- `agent-service/lib/mcp/registry.ts`: `MCP_SERVERS`, the list of every server. The portal docs page (`/portal/mcp`) is generated from it. Add the new server here.
- `agent-service/lib/portal/links.ts` and `agent-service/lib/i18n/messages.ts`: portal host cards. Only for a service with its own web UI (see step 6).
- `agent-service/lib/mcp/server.ts`: JSON-RPC dispatch. Exports `McpServerDef`, `McpTool`, `McpContext`, `McpResource`. Do not change for a new server.
- `agent-service/lib/mcp/http.ts`: `handleMcpPost(req, server)` (auth, body parse, batch, SSE switch) and `methodNotAllowed`. Do not change for a new server.
- `agent-service/lib/mcp/auth.ts`: Keycloak bearer verification. Every endpoint requires a valid token.
- `agent-service/lib/mcp/owner.ts`: `ownerOf(ctx)`, the token's `sub`. Use it for per-user data such as secrets.
- `agent-service/lib/mcp/ui.ts`: MCP Apps widgets and elicitation (see "Show native UI").
- `agent-service/lib/db/pool.ts`: shared pgvector connection pool (`query`, `withClient`, `withTransaction`, `toVectorLiteral`, `checkPgvector`). Use it for all database access.
- `agent-service/lib/mcp/servers/<name>.ts`: the new server definition. Create this.
- `agent-service/app/api/mcp/<name>/route.ts`: the new route. Create this.
- `agent-service/app/api/mcp/[name]/protected-resource/route.ts`: generic OAuth protected-resource metadata (RFC 9728) for every server. You do not write it for a new server. The Step 6 check covers it.
- `agent-service/app/portal/mcp/page.tsx`: the docs page. It reads the registry, so it needs no edit.
- `openwebui/mcp/tool-server-<name>.json`: the Open WebUI tool-server registration for the new endpoint. Create this. These files are tracked in git.
- `env/.env.agent-service.example` and `env/.env.agent-service`: agent-service's own settings (see step 7).

## Steps

1. **Pick a name.** Lowercase, one word or kebab-case, e.g. `docs` or `ticket-search`. It becomes the URL segment and the default `serverInfo.name`. It must match `^[a-z0-9-]+$`, the pattern the protected-resource route enforces.

2. **Write the server definition** at `agent-service/lib/mcp/servers/<name>.ts`:

   ```ts
   import type { McpServerDef } from "../server";

   /** Served at /api/mcp/<name>. */
   export const <camelName>Server: McpServerDef = {
     name: "<name>",
     version: "0.1.0",
     tools: [
       {
         name: "tool_name",
         description: "What the tool does, written for the model.",
         inputSchema: {
           type: "object",
           properties: { query: { type: "string", description: "..." } },
           required: ["query"],
           additionalProperties: false,
         },
         handler: async (args, ctx) => {
           if (typeof args.query !== "string") throw new Error('"query" must be a string');
           return "text result";
         },
       },
     ],
   };
   ```

   Rules for handlers:
   - Validate every argument. Throw `Error` with a readable message. Errors are returned to the model as `isError: true`, so the message should explain the fix.
   - Return a string. For structured data, return `JSON.stringify(value, null, 2)`. To return a widget or structured content, return `{ text, structuredContent }` (see "Show native UI").
   - `ctx.claims` holds the verified Keycloak token claims (`sub`, `preferred_username`, etc.). Use them for per-user behaviour, and use `ownerOf(ctx)` for per-user storage.
   - Never log or return the raw token.

3. **Create the route** at `agent-service/app/api/mcp/<name>/route.ts`. Copy the pattern from `app/api/mcp/ncbi/route.ts`, adjusting the import depth and names:

   ```ts
   import { handleMcpPost, methodNotAllowed } from "../../../../lib/mcp/http";
   import { <camelName>Server } from "../../../../lib/mcp/servers/<name>";

   export const dynamic = "force-dynamic";
   export const runtime = "nodejs";

   export function POST(req: Request): Promise<Response> {
     return handleMcpPost(req, <camelName>Server);
   }

   export const GET = methodNotAllowed;
   export const DELETE = methodNotAllowed;
   ```

   The relative path to `lib/` has four `../` segments from `app/api/mcp/<name>/`. Use relative imports. The project has no `@/` path alias.

3a. **Create the Open WebUI tool-server file** at `openwebui/mcp/tool-server-<name>.json`, so the service can be registered in Open WebUI by importing the file. Use the same shape as the existing files in `openwebui/mcp/` (for example `tool-server-docling.json`). It is a JSON array with one object, indented with 4 spaces:

   ```json
   [
       {
           "type": "mcp",
           "url": "https://app.192-168-0-107.sslip.io/api/mcp/<name>",
           "spec_type": "url",
           "spec": "",
           "path": "openapi.json",
           "auth_type": "oauth_2.1_static",
           "key": "",
           "info": {
               "id": "<name>",
               "name": "<Human-readable title>",
               "description": "<One or two sentences on what the service does and when to use it, written for the model.>",
               "oauth_resource_parameter": "auto"
           }
       }
   ]
   ```

   Rules:
   - The `url` host is the sample host `app.192-168-0-107.sslip.io`, which every existing file uses. Copy it from an existing file. Do not put the deployment host in this file. `openwebui/mcp/README.md` explains how a user replaces it locally before import.
   - `info.id` is the `<name>` from step 1. `info.name` is a readable title. `info.description` should match the server's purpose, and it is the text Open WebUI shows for the tool.
   - Keep the key order above, so the files stay consistent.
   - Use the same `auth_type` as the existing files. Every endpoint requires a Keycloak bearer token.
   - Don't add a `key` value or any secret. The file is committed.
   - Check that it parses: `python3 -m json.tool openwebui/mcp/tool-server-<name>.json > /dev/null`.

4. **Register the server in the portal docs.** Open `agent-service/lib/mcp/registry.ts` and add the import and an entry to `MCP_SERVERS`. The `/portal/mcp` page reads this list, so the new server and its tools appear there with no other change. The portal home page doesn't list MCP servers itself, so don't add MCP entries there. Also add the endpoint and tools to the table in `doc/mcp-open-webui-setup.md`, section 5.

   ```ts
   import { <camelName>Server } from "./servers/<name>";

   export const MCP_SERVERS: McpServerDef[] = [
     // ...existing servers
     <camelName>Server,
   ];
   ```

5. **Do not add ports or nginx changes.** The catch-all `location /` already sends `/api/mcp/<name>` on `APP_HOST` to `agent-service:3000`. Only a path that matches a more specific nginx location (such as `/api/mcp/line`) goes elsewhere, so check that the new name does not collide with one.

6. **Portal host card (only if the service has a web UI).** A plain MCP endpoint needs no card. A service with its own UI (for example a dashboard) gets a card on the portal home page:
   - Add its public URL to the shared env files as `<NAME>_PUBLIC_URL` (`.env`, and `.env.example`). Ask the user for the value.
   - Add an entry to the `candidates` list in `lib/portal/links.ts`, with the matching env var name.
   - Add `title` and `description` to the `hosts` object in **both** `en` and `zh-TW` in `lib/i18n/messages.ts`. TypeScript fails the build if a locale is missing a key. Write the Traditional Chinese text yourself, and say in the report that it should be checked by a native speaker.
   - The card appears only when the env var is set, so an unset value is safe.

7. **Config.** agent-service reads its settings from `env/.env.agent-service`, not from the root `.env`. If the server needs new settings (upstream URLs, timeouts, API keys), add the names to `env/.env.agent-service.example` with placeholder values, and read them with `process.env`. Add real values to `env/.env.agent-service` only if the user gives them, and ask the user for secret values. Add to `env/.env.dev` only for a non-secret dev override. Never put literal values in compose files, and never read or print `env/.env.agent-service` or `env/.env.dev`.

   The MCP code reads these names today, so a new server can use them without new config: `AGENT_DATABASE_URL`, `APP_PUBLIC_URL`, `OIDC_ISSUER`, `MCP_JWT_ISSUER`, `MCP_JWKS_URL`, `MCP_JWT_AUDIENCE`, and `PG_POOL_MAX`.

8. **No new dependencies unless required.** The MCP layer is hand-written JSON-RPC. If a new npm package is needed, install it in the container only (see below). Don't run npm on the host.

## Show native UI in Open WebUI (widgets and prompts)

Use these when the MCP client should render the UI. Both mechanisms are in `agent-service/lib/mcp/ui.ts`. There is no REST helper for Open WebUI chat events in agent-service today. Do not call one, and do not add config for one.

### MCP Apps: an interactive widget in the message

1. Write the HTML and register it as a resource:

   ```ts
   import { widgetResource, withWidget } from "../ui";

   const CHART_URI = "ui://<name>/chart.html";   // must start with ui://
   export const myServer: McpServerDef = {
     name: "<name>", version: "0.1.0",
     resources: [widgetResource(CHART_URI, "Chart widget", CHART_HTML)],
     tools: [
       withWidget({
         name: "show_chart",
         description: "...",
         inputSchema: { type: "object", properties: {}, additionalProperties: false },
         handler: async () => ({
           text: "Chart widget rendered.",                                  // what the model sees
           structuredContent: { labels: ["Q1", "Q2"], values: [120, 185] }, // what the widget gets
         }),
       }, CHART_URI),
     ],
   };
   ```

2. The server answers `resources/list` and `resources/read`, and `tools/list` includes `_meta.ui.resourceUri`. This is stateless. Nothing else is needed on the server.
3. The iframe talks back over `postMessage` with JSON-RPC: `ui/message` posts a follow-up prompt, and `tools/call` calls a tool on this same endpoint. The widget's message handler in the HTML must match the host's bridge format. Verify it against the Open WebUI version in use before relying on it.

### Elicitation: a form or URL modal the user answers

Elicitation is a server→client request, so it needs `tools/call` to run as SSE. Open WebUI sends `Accept: text/event-stream`, and `http.ts` switches to SSE automatically.

```ts
import { elicitForm, elicitUrl, elicitationComplete } from "../ui";

handler: async (args, ctx) => {
  // Form mode: the user fills in a modal.
  const r = await elicitForm(ctx, "Enter deployment parameters:", {
    type: "object",
    properties: {
      environment: { type: "string", title: "Target Environment", enum: ["staging", "production"] },
      dryRun: { type: "boolean", title: "Dry Run", default: true },
    },
    required: ["environment"],
  });
  if (r.action === "unsupported") return "This client cannot show interactive prompts.";
  if (r.action !== "accept") return "Cancelled.";
  const env = String(r.content.environment);

  // URL mode: the user opens an external page (e.g. OAuth). Use a new id per prompt.
  const u = await elicitUrl(ctx, "Please authorize:", "https://...", crypto.randomUUID());
  // elicitationComplete(ctx, id) sends notifications/elicitation/complete. Only works while the call is still open.
  return `Deploying to ${env}`;
},
```

Outcomes: `accept` (with `content`), `decline`, `cancel`, or `unsupported`. Always handle `unsupported`. It means the client didn't open an SSE stream, so the tool can't ask.

**Single replica only.** The user's answer comes back as a separate POST, which must reach the same process holding the pending request (`lib/mcp/stream.ts`). Keep `agent-service` at one replica, or add sticky routing, before using elicitation. Pending requests time out after 5 minutes.

### Which to use

- The result should be an interactive widget → MCP Apps (`widgetResource` + `withWidget`).
- The tool needs input or a click from the user before it can finish → elicitation.
- Otherwise return plain text, or `JSON.stringify` structured data.

## Use the pgvector pool for database access

Tools that read or write PostgreSQL must use `agent-service/lib/db/pool.ts`. Don't create a `new Pool()` or a `pg.Client` in a handler. The pool is shared, cached on `globalThis`, and limited by `PG_POOL_MAX`.

```ts
import { query, withClient, withTransaction, toVectorLiteral } from "../../db/pool";

handler: async (args) => {
  if (typeof args.query !== "string") throw new Error('"query" must be a string');

  // One statement: parameters are $1, $2, ... Never interpolate user input into the SQL text.
  const { rows } = await query<{ id: string; title: string }>(
    "SELECT id, title FROM documents WHERE title ILIKE $1 LIMIT 10",
    [`%${args.query}%`],
  );

  // Vector search: pass the embedding as a pgvector literal, cast in SQL.
  // const vec = toVectorLiteral(embedding);
  // query("SELECT id FROM items ORDER BY embedding <=> $1::vector LIMIT 5", [vec]);

  // Several statements that must succeed together:
  // await withTransaction(async (client) => { await client.query("..."); await client.query("..."); });

  return JSON.stringify(rows, null, 2);
},
```

Rules:
- `AGENT_DATABASE_URL` must be set in `env/.env.agent-service` (the `agent` database on `pgvector`). `getPool()` throws if it is missing, and the tool then returns the error to the model.
- Use `withClient` only when you need one connection for several statements without a transaction. It always releases the client.
- Check that pgvector is available with `checkPgvector()` when a tool depends on it. It returns `{ ok: false, reason }` instead of throwing.
- Don't log query results or connection strings. Rows can contain user data.

## Verify

Hot reload is on, so there is no restart for code changes. Check types with:

```
docker compose -f docker-compose.yml -f docker-compose.dev.yml exec agent-service npx tsc --noEmit
```

Check the portal too. Open `https://app.<host>/portal/mcp` while signed in and confirm the new server appears with its tools. If it has a web UI, also check the card on `https://app.<host>/portal`. Both pages need a session, so check them in a browser rather than with `curl`.

Check the endpoint once the stack is running. The token must come from Keycloak and must not be pasted into logs:

```
curl -sk https://app.<host>/api/mcp/<name> -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Then call a tool with `"method":"tools/call"` and `"params":{"name":"tool_name","arguments":{...}}`. Expected: `200` with `result.tools` or `result.content`. A missing token gives `401`, and a method that doesn't exist gives JSON-RPC error `-32601`.

Check the protected-resource metadata. Open WebUI reads it after a `401`, so it must answer without a token:

```
curl -sk https://app.<host>/api/mcp/<name>/protected-resource
```

Expect `200` with JSON that names the resource and the issuer. A name that fails `^[a-z0-9-]+$` gives `404`.

If the stack isn't running, the `curl` checks can't run. Say so in the final report. Type-check alone is not enough to commit when the endpoint has not been exercised.

## Commit on success

Commit only when the whole implementation succeeded. Success means all of these hold:
- Every step above was completed with no error, including `openwebui/mcp/tool-server-<name>.json`, which parses.
- `tsc --noEmit` passes.
- The endpoint checks passed, or the stack is confirmed not running and the report says so.
- No blocker remains and there is no open question for the user to decide (for example, a missing config value or an unclear tool behaviour).

If any condition fails, don't commit. Leave the changes in the working tree and report what is blocking.

When the work succeeded:

1. Check the identity with `git config user.name` and `git config user.email`. Use the configured identity only. Don't set or change it.
2. Stage only the files this service created or changed: `agent-service/lib/mcp/servers/<name>.ts`, `agent-service/app/api/mcp/<name>/route.ts`, `agent-service/lib/mcp/registry.ts`, `doc/mcp-open-webui-setup.md`, `openwebui/mcp/tool-server-<name>.json`, `env/.env.agent-service.example` if config was added, and `agent-service/package.json` plus `agent-service/package-lock.json` if a package was installed. If the service has a portal card, also stage `agent-service/lib/portal/links.ts`, `agent-service/lib/i18n/messages.ts`, and `.env.example`. Also stage any other source file you edited on purpose. Don't use `git add -A` or `git add .`. Never stage `.env`, `env/.env.agent-service`, `env/.env.dev`, `certs/*`, or `node_modules/`.
3. Run `git status` and confirm the staged list contains only those files.
4. Commit with a short imperative message, for example `Add <name> MCP service`. Add a body only if it helps the reader.
5. Do not add a `Co-Authored-By` trailer, a "Generated with Claude Code" footer, or any other agent attribution. The project `CLAUDE.md` forbids these.
6. Don't push. Pushing is a separate, outward-facing step that needs the user's go-ahead.

## Install a new npm package (only case needing a restart)

```
docker compose -f docker-compose.yml -f docker-compose.dev.yml exec agent-service npm install <pkg>
docker compose -f docker-compose.yml -f docker-compose.dev.yml restart agent-service
```

## Don'ts

- Don't make one endpoint serve several servers. Use one route per server.
- Don't skip the registry (`lib/mcp/registry.ts`). A server missing from it has no docs page entry.
- Don't open database connections outside `lib/db/pool.ts`, and don't build SQL from user input.
- Don't skip auth on a new route. `handleMcpPost` already runs `authenticate`. Don't write a route that bypasses it.
- Don't add an nginx location for a server that fits in agent-service. The catch-all already routes it. A separate container needs the user's approval (Step 0).
- Don't put the deployment host in `openwebui/mcp/tool-server-<name>.json`. Use the sample host the other files use.
- Commit only after a successful implementation, as described in "Commit on success". Don't commit on partial work, blockers, or open questions. Don't push.
- Don't add `Co-Authored-By` trailers or agent attribution to commits.
