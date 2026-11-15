---
name: implement-mcp-service
description: Add a new MCP server endpoint to agent-service (Next.js App Router). Use when asked to implement, add, or scaffold an MCP service, MCP server, or MCP tool in this repo.
---

# Implement an MCP service in agent-service

Each MCP server is one endpoint: `POST /api/mcp/<name>`. Tools live inside the server definition, not in separate endpoints. Shared logic is in `agent-service/lib/mcp/`. Existing examples: `ncbi`, `openfda`, `docling`, `gpss-api`.

## Files involved

- `agent-service/lib/mcp/registry.ts`: `MCP_SERVERS`, the list of every server. The portal docs page (`/portal/mcp`) is generated from it. Add the new server here.
- `agent-service/lib/portal/links.ts` and `agent-service/lib/i18n/messages.ts`: portal host cards. Only for a service with its own web UI (see step 6).
- `agent-service/lib/mcp/server.ts`: JSON-RPC dispatch. Exports `McpServerDef`, `McpTool`, `McpContext`. Do not change for a new server.
- `agent-service/lib/mcp/http.ts`: `handleMcpPost(req, server)` (auth, body parse, batch) and `methodNotAllowed`. Do not change for a new server.
- `agent-service/lib/mcp/auth.ts`: Keycloak bearer verification. Every endpoint requires a valid token.
- `agent-service/lib/db/pool.ts`: shared pgvector connection pool (`query`, `withClient`, `withTransaction`, `toVectorLiteral`, `checkPgvector`). Use it for all database access.
- `agent-service/lib/mcp/servers/<name>.ts`: the new server definition. Create this.
- `agent-service/app/api/mcp/<name>/route.ts`: the new route. Create this.
- `agent-service/app/portal/mcp/page.tsx`: the docs page. It reads the registry, so it needs no edit.
- `openwebui/mcp/tool-server-<name>.json`: the Open WebUI tool-server registration for the new endpoint. Create this. It is gitignored (`openwebui/mcp/*.json`), so it is never committed. `openwebui/mcp/tool-server-example.json.example` is the tracked template.

## Steps

1. **Pick a name.** Lowercase, one word or kebab-case, e.g. `docs` or `ticket-search`. It becomes the URL segment and the default `serverInfo.name`.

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
   - Return a string. For structured data, return `JSON.stringify(value, null, 2)`.
   - `ctx.claims` holds the verified Keycloak token claims (`sub`, `preferred_username`, etc.). Use them for per-user behaviour.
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

3a. **Create the Open WebUI tool-server file** at `openwebui/mcp/tool-server-<name>.json`, so the service can be registered in Open WebUI by importing the file. Use the same shape as the existing files in `openwebui/mcp/` (for example `tool-server-docling.json`). It is a JSON array with one object:

   ```json
   [
       {
           "type": "mcp",
           "url": "https://app.<host>/api/mcp/<name>",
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
   - `<host>` is the `APP_HOST` the other files in `openwebui/mcp/` already use. Copy the host from an existing file. Don't read `.env` to find it.
   - `info.id` is the `<name>` from step 1. `info.name` is a readable title. `info.description` should match the server's purpose, and it's the text Open WebUI shows for the tool.
   - Keep the 4-space indentation and the key order above, so the files stay consistent.
   - Use the same `auth_type` as the existing files. Every endpoint requires a Keycloak bearer token.
   - Don't add a `key` value or any secret. The file is committed.
   - Check that it parses: `python3 -m json.tool openwebui/mcp/tool-server-<name>.json > /dev/null`.
   - The file is gitignored (`openwebui/mcp/*.json`) because it holds the deployment host. Don't force-add it. Keep `openwebui/mcp/tool-server-example.json.example` in sync with the format above if the format changes.

4. **Register the server in the portal docs.** Open `agent-service/lib/mcp/registry.ts` and add the import and an entry to `MCP_SERVERS`. The `/portal/mcp` page reads this list, so the new server and its tools appear there with no other change. The portal home page doesn't list MCP servers itself, so don't add MCP entries there. Also add the endpoint and tools to the table in `doc/mcp-open-webui-setup.md`, section 5.

   ```ts
   import { <camelName>Server } from "./servers/<name>";

   export const MCP_SERVERS: McpServerDef[] = [
     // ...existing servers
     <camelName>Server,
   ];
   ```

5. **Do not add ports or nginx changes.** nginx already sends everything on `APP_HOST` to `agent-service:3000`, so `/api/mcp/<name>` is reachable with no changes.

6. **Portal host card (only if the service has a web UI).** A plain MCP endpoint needs no card. A service with its own UI (for example a dashboard) gets a card on the portal home page:
   - Add its public URL to the shared env files as `<NAME>_PUBLIC_URL` (`.env`, and `.env.example`). Ask the user for the value.
   - Add an entry to the `candidates` list in `lib/portal/links.ts`, with the matching env var name.
   - Add `title` and `description` to the `hosts` object in **both** `en` and `zh-TW` in `lib/i18n/messages.ts`. TypeScript fails the build if a locale is missing a key. Write the Traditional Chinese text yourself, and say in the report that it should be checked by a native speaker.
   - The card appears only when the env var is set, so an unset value is safe.

7. **Config.** If the server needs new settings (upstream URLs, API keys), add the names to `.env` and `.env.dev` and read them with `process.env`. Never put literal values in compose files, and never read or print `.env` or `.env.dev`. Ask the user for values.

8. **No new dependencies unless required.** The MCP layer is hand-written JSON-RPC. If a new npm package is needed, install it in the container only (see below). Don't run npm on the host.

## Use the Open WebUI event helper

To show progress, notifications, or results inside the Open WebUI chat while a tool runs, use `agent-service/lib/mcp/openwebui.ts`. It posts events to `POST /api/v1/chats/{chat_id}/messages/{message_id}/event` on Open WebUI.

1. **Import it and create it from the tool's context:**

   ```ts
   import { openWebUIEvents } from "../openwebui";

   handler: async (args, ctx) => {
     const ui = openWebUIEvents(ctx);   // ui.available is false outside Open WebUI; calls are then no-ops
     await ui.status("Querying database...");
     // ... do the work ...
     await ui.status("Query finished", true);   // done=true stops the loading animation
     await ui.notify("Sync completed.", "success");
     return "result text";
   },
   ```

2. **Available methods** (all `async`, all best-effort, none throw):
   - `status(description, done?)`: progress banner. Send `done: true` at the end.
   - `notify(content, "info" | "success" | "warning" | "error")`: toast.
   - `replace(content)`: overwrite the message bubble.
   - `append(content)`: append text to the bubble (best in Legacy tool mode).
   - `followUps(items)`: clickable follow-up chips.
   - `setTitle(title)`: rename the chat.
   - `setTags(tags)`: add chat tags.
   - `error(content)`: error banner on the message.
   - `send({ type, data })`: any other event type.

3. **Make Open WebUI forward the ids.** Pick one:
   - Global: set `ENABLE_FORWARD_USER_INFO_HEADERS=True` on the `open-webui` service (in `.env`). It sends `X-OpenWebUI-Chat-Id` and `X-OpenWebUI-Message-Id`.
   - Per connection: in the MCP connection settings, add headers `X-Chat-Id: {{CHAT_ID}}` and `X-Message-Id: {{MESSAGE_ID}}`.

   The helper reads either pair. The MCP endpoint still requires a Keycloak bearer token, so the Open WebUI connection must also send `Authorization: Bearer <token>`.

4. **Config (names only, in `.env` and `.env.dev`):**
   - `OPEN_WEBUI_URL`: internal base URL, `http://open-webui:3000`. Open WebUI binds `PORT` from the shared `.env` (3000), not its image default of 8080. agent-service and open-webui share the `backend` network.
   - `OPEN_WEBUI_API_KEY`: created in Open WebUI under Settings > Account > API Keys. Ask the user for the value; never read or print it.

5. **Check it works.** Without the ids or config the helper does nothing and the tool still returns normally. A failed POST logs a warning from agent-service (`Open WebUI event "..." failed: HTTP <code>`). Read it with `docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f agent-service`.

Don't put event calls in the tool's return path. Keep the helper calls around the work, and let the return value carry the final answer.

## Show native UI in Open WebUI (widgets and prompts)

Use these when the MCP client should render the UI, not the REST event helper above. Two mechanisms, both in `agent-service/lib/mcp/ui.ts`. The old `demo` server, which had one tool per mechanism, has been removed. Use git history to see it if needed.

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

- Open WebUI shows a status banner, toast, or appended text from a running tool → `openWebUIEvents` (REST, see above).
- The result should be an interactive widget → MCP Apps (`widgetResource` + `withWidget`).
- The tool needs input or a click from the user before it can finish → elicitation.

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
- `AGENT_DATABASE_URL` must be set in `.env` (the `agent` database on `pgvector`). `getPool()` throws if it is missing, and the tool then returns the error to the model.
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

If the stack isn't running, the `curl` checks can't run. Say so in the final report. Type-check alone is not enough to commit when the endpoint has not been exercised.

## Commit on success

Commit only when the whole implementation succeeded. Success means all of these hold:
- Every step above was completed with no error, including the gitignored `openwebui/mcp/tool-server-<name>.json` file, which parses.
- `tsc --noEmit` passes.
- The endpoint checks passed, or the stack is confirmed not running and the report says so.
- No blocker remains and there is no open question for the user to decide (for example, a missing config value or an unclear tool behaviour).

If any condition fails, don't commit. Leave the changes in the working tree and report what is blocking.

When the work succeeded:

1. Check the identity with `git config user.name` and `git config user.email`. Use the configured identity only. Don't set or change it.
2. Stage only the files this service created or changed: `agent-service/lib/mcp/servers/<name>.ts`, `agent-service/app/api/mcp/<name>/route.ts`, `agent-service/lib/mcp/registry.ts`, `doc/mcp-open-webui-setup.md`, and `agent-service/package.json` plus `agent-service/package-lock.json` if a package was installed. If the service has a portal card, also stage `agent-service/lib/portal/links.ts`, `agent-service/lib/i18n/messages.ts`, and `.env.example`. Also stage any other source file you edited on purpose. Don't use `git add -A` or `git add .`. Never stage `.env`, `.env.dev`, `certs/*`, or `node_modules/`.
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
- Commit only after a successful implementation, as described in "Commit on success". Don't commit on partial work, blockers, or open questions. Don't push.
- Don't add `Co-Authored-By` trailers or agent attribution to commits.
