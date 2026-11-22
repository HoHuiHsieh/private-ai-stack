---
name: implement-service
description: Scaffold a new service with its own git repo under services/<name>/, prod and dev compose files, and a models.json that configures tiered LLM, VLM, embedding and audio models from several sources (OpenAI, Anthropic, Ollama, vLLM, ...). For a frontend, add an application card to the agent-service portal. Use when asked to implement, add, or scaffold a service that should run via ./start.sh prod|dev <service>.
---

# Implement a service in its own repo

A service is a separate git repo at `services/<name>/`, inside this project but not tracked by the root repo (the root `.gitignore` already ignores `services/*/`). It is started with `./start.sh prod <name>` or `./start.sh dev <name>`. Those commands read `services/<name>/docker-compose.yml`, plus `docker-compose.dev.yml` in dev mode.

Use `agent-service/` as the reference for conventions (Dockerfile with `dev` and `runner` targets, `env_file` layering, bind-mounted config). The root stack is `docker-compose.yml` and `docker-compose.dev.yml`.

## Resulting layout

```
services/<name>/
├── .git/                       # own repo, own history
├── .gitignore                  # ignores env/* (except examples), node_modules, build output
├── Dockerfile                  # targets: dev (hot reload), runner (prod)
├── docker-compose.yml          # prod services (what ./start.sh prod <name> runs)
├── docker-compose.dev.yml      # dev overrides (what ./start.sh dev <name> adds)
├── env/
│   ├── .env.<name>.example     # tracked template for service secrets and settings
│   ├── .env.dev                # tracked, non-secret dev overrides only (optional)
│   └── .env.<name>             # real values, gitignored, never read or printed by Claude
├── src/                        # service code (language: see step 1)
└── README.md
```

## Step 1: Confirm the inputs

Take these from the user. If one is missing, ask. Do not guess secrets or hostnames.

- **Name**: lowercase kebab-case, e.g. `doc-qa`. It becomes the directory, the compose project (`private-ai-stack-<name>`), and the `./start.sh` argument.
- **Purpose and interface**: what HTTP endpoints or jobs it provides, and its internal port (no host port).
- **Language**: default to TypeScript on Node to match `agent-service`, unless the user says otherwise.
- **Models it needs**: which of `llm`, `vlm`, `embedding`, `audio` it uses, and which sources (see the source table below).
- **Public exposure**: default is none (reachable only on the `backend` network). Adding an nginx route changes root `nginx/` and `.env`, so propose it and wait for approval.
- **Frontend**: whether the service has a browser UI or dashboard. If it does, it must get an application card on the agent-service portal (`/portal`) and a public URL.
- **Scheduling**: does it run anything later or on a repeat (reminders, delayed jobs, periodic syncs)? If yes, Step 7 gives it a database table and a worker, the same design as agent-service.
- **Access control**: does it need to know who the caller is, or limit what they can do? If yes, which roles may use it (for example `<name>-user` and `<name>-admin`), and does it have a browser login or only an API that other clients call with a bearer token? Step 5 covers the Keycloak setup. A service that serves users must not be left open.

**Approval gate:** creating files is fine. Before the first `./start.sh ... <name>` that starts containers, confirm with the user. Per the project's memory rule, do not add or start containers the user has not approved.

## Step 2: Create the repo

```
mkdir -p services/<name> && cd services/<name> && git init
```

Write `.gitignore`:

```
env/*
!env/*.example
!env/.env.dev
node_modules/
dist/
.next/
*.tsbuildinfo
```

Use the root `models.json.example` as the tracked template. The real root `models.json` is gitignored
because it contains API keys; create it from the example and fill provider credentials locally.

## Step 3: `models.json` (tiered model configuration)

The shared root `models.json` is copied from `models.json.example`. Each service compose file bind-mounts
`../../models.json` read-only at `/app/config/models.json`. The service reads it at startup. Restart the
service after changing it.

### Schema

```json
{
  "version": 1,
  "sources": {
    "openai": {
      "type": "openai",
      "baseUrl": "https://api.openai.com/v1",
      "apiKey": "REPLACE_WITH_OPENAI_API_KEY"
    },
    "anthropic": {
      "type": "anthropic",
      "baseUrl": "https://api.anthropic.com",
      "apiKey": "REPLACE_WITH_ANTHROPIC_API_KEY"
    },
    "local-ollama": {
      "type": "ollama",
      "baseUrl": "http://ollama:11434"
    },
    "local-vllm": {
      "type": "openai-compatible",
      "baseUrl": "http://host.docker.internal:8000/v1",
      "apiKey": "REPLACE_WITH_VLLM_API_KEY"
    },
    "local-whisper": {
      "type": "openai-compatible",
      "baseUrl": "http://whisper:8000/v1"
    }
  },
  "models": {
    "llm": {
      "tiers": {
        "fast":     { "source": "local-ollama", "model": "qwen3:8b" },
        "standard": { "source": "anthropic",    "model": "claude-sonnet-5-5" },
        "premium":  { "source": "openai",       "model": "gpt-5" }
      }
    },
    "vlm": {
      "tiers": {
        "standard": { "source": "openai", "model": "gpt-4.1" }
      }
    },
    "embedding": {
      "tiers": {
        "standard": { "source": "local-ollama", "model": "bge-m3", "dimensions": 1024 }
      }
    },
    "audio": {
      "tiers": {
        "standard": { "source": "local-whisper", "model": "Systran/faster-whisper-large-v3", "task": "transcription" }
      }
    }
  }
}
```

The model IDs above are examples. Check the current IDs with the provider's docs or `/v1/models` before you rely on them. The Claude IDs in the example are from the current family.

### Rules

- **Top-level keys**: `version` (must be `1`), `sources`, and `models`. `models` may omit a category the service does not use, but the code must throw if it asks for an absent category.
- **Categories**: exactly `llm`, `vlm`, `embedding`, `audio`.
- **Tiers**: each category maps tier names to a model entry. Recommended names are `fast`, `standard`, and `premium`. The loader accepts any name, but each service should document the tiers it expects.
- **Tier entries**: `source` must be a key in `sources`, and `model` is the provider's model ID. Optional extras: `dimensions` for embeddings, `task` (`transcription` or `speech`) for audio.
- **Source types and where they point**:

  | `type` | Client | Typical `baseUrl` |
  |---|---|---|
  | `openai` | OpenAI API | `https://api.openai.com/v1` |
  | `anthropic` | Anthropic Messages API | `https://api.anthropic.com` |
  | `ollama` | Ollama (native or `/v1`) | `http://ollama:11434` (root stack's `ollama` service, `backend` network) |
  | `openai-compatible` | Any OpenAI-style server: vLLM, Speaches (`whisper`), llama.cpp, LM Studio | vLLM on the host: `http://host.docker.internal:<port>/v1` (needs `extra_hosts`) |

  vLLM is `openai-compatible`. There is no separate `vllm` type.
- **API keys go in the root `models.json`, not in the tracked example.** Put each real key in the source's `apiKey` field and keep the root `models.json` gitignored. Omit `apiKey` when the source needs no key.
- **Validate at startup.** The loader must check: `version === 1`; every category and tier is well-formed; every `source` exists; `apiKey` is a non-empty string when present; tier names are unique within a category. Reject the old `apiKeyEnv` field.
- **Expose a single lookup**, for example `getModel(category, tier)`, that returns `{ type, baseUrl, apiKey, model, ...extras }`. Application code asks for a tier, never a provider or model ID.

Put the loader at `src/config/models.ts` (or the language equivalent). Keep the file path in one constant, `/app/config/models.json`, and have the compose mount target match it.

## Step 4: Compose files

### `docker-compose.yml` (prod)

```yaml
# Prod services for <name>. Started by: ./start.sh prod <name>
name: private-ai-stack-<name>

services:
  <name>:
    build:
      context: .
      target: runner
    env_file:
      - ../../.env                 # shared hostnames and CA bundle (root stack)
      - ./env/.env.<name>          # service secrets and settings
    volumes:
      - ../../models.json:/app/config/models.json:ro
      - ../../certs:/certs:ro      # only if the service needs the stack CA
    networks: [backend]
    restart: unless-stopped

networks:
  backend:
    external: true
    name: private-ai-stack_backend   # root stack network; root stack must be up first
```

Rules:
- **No `ports:`.** Reach the service at `http://<name>:<port>` from other containers on `backend`.
- **Config in env files.** Add values to `env/.env.<name>` (or `.env` if shared) and mirror them in `env/.env.<name>.example`. Do not add `environment:` entries. `${VAR}` interpolation for hostnames is the only exception.
- **Add a healthcheck** if the service exposes a health endpoint.
- **Join `backend` only.** Add more networks only if the user asks.
- **Use the external network name as written.** It is the root project name (`private-ai-stack`) plus `_backend`. If the root `name:` changes, update this too.
- For a service that needs a host service such as vLLM, add `extra_hosts: ["host.docker.internal:host-gateway"]`, as the root stack does.
- The compose project name is `private-ai-stack-<name>`, so `--remove-orphans` in `start.sh` never touches the root stack.

### `docker-compose.dev.yml` (dev)

```yaml
# Dev overrides for <name>. Started by: ./start.sh dev <name>
services:
  <name>:
    build:
      target: dev
    env_file:
      - ../../.env
      - ./env/.env.<name>
      - ./env/.env.dev             # dev overrides win over .env.<name>
    command: ["npm", "run", "dev"]
    volumes:
      - ./:/app
      - <name>_node_modules:/app/node_modules

volumes:
  <name>_node_modules:
```

`models.json` stays mounted from the prod file, so dev reads the same config. The dev file does not repeat the mount.

Validate both files without printing resolved secrets:

```
docker compose --env-file .env -f services/<name>/docker-compose.yml -f services/<name>/docker-compose.dev.yml config -q
```

Add `-q` so nothing is printed. Never run `config` without `-q`, because it prints interpolated env values.

## Step 5: Keycloak access control (when the service needs it)

Do this step for every service that needs access control, which is any service that serves users or an API that should be limited to some users. Skip it only for a service that is reachable only inside the backend network with no user or token check. Say so in the report.

The stack already has Keycloak as its identity provider. It is in `keycloak/realm.json` (the realm imported at first start) and runs in the root compose file. Follow the existing pattern: `openwebui-user` and `openwebui-admin` are realm roles, `agent-service` and `bookstack` each have a confidential client, and the client IDs and secrets come from `${...}` placeholders that Keycloak expands from its env file.

### 5a. Plan the roles

- Pick the roles from Step 1 and use the pattern `<name>-user` and, if there are admin actions, `<name>-admin`. Keep these as realm roles, the way `openwebui-*` are.
- Decide the default: a user with no role gets no access. The service must reject them, not just hide the feature.

### 5b. Add the client (only for a browser login, not for a bearer-token API alone)

For a service with a web UI or an OIDC login, add a confidential client to `keycloak/realm.json` in the same shape as `bookstack`:

```json
{
  "clientId": "${<NAME>_OIDC_CLIENT_ID}",
  "name": "<Human-readable name>",
  "enabled": true,
  "protocol": "openid-connect",
  "publicClient": false,
  "secret": "${<NAME>_OIDC_CLIENT_SECRET}",
  "standardFlowEnabled": true,
  "rootUrl": "${<NAME>_PUBLIC_URL}",
  "redirectUris": ["${<NAME>_PUBLIC_URL}/<callback-path>"],
  "webOrigins": ["${<NAME>_PUBLIC_URL}"],
  "defaultClientScopes": ["openid", "email", "profile", "roles"]
}
```

- Never write a secret as a literal in `realm.json`. Use the placeholder, and set the value in `env/.env.keycloak`.
- `roles` must be among `defaultClientScopes`, so the role claim reaches the token. `agent-service` and `open-webui` already include it.
- For an API-only service that other clients call with bearer tokens (like the BookStack MCP), no client is needed. The service only checks the token: issuer, signature via JWKS, audience, and the role.

### 5c. Add the roles and env names

- Add each role to `roles.realm` in `keycloak/realm.json`.
- Add every new `${...}` name to `env/.env.keycloak.example`, and set the real values in `env/.env.keycloak` (the user fills these in). Claude must not read or print that file.
- Mirror the service's own settings (issuer, JWKS URL, audience, client ID and secret) in `env/.env.<name>.example`.

`keycloak/realm.json` may already have uncommitted changes. Edit only the lines you need, and check `git diff` afterward.

### 5d. Enforce the check in the service

- Verify the bearer token on every request: issuer, JWKS signature, audience, and expiry. Reuse the approach in `agent-service/lib/mcp/auth.ts` (`verifyJwt`, env `MCP_JWT_ISSUER`, `MCP_JWKS_URL`, `MCP_JWT_AUDIENCE`).
- Read the roles from `realm_access.roles` in the verified token, the same as `currentCaller()` in `agent-service/lib/secrets/api.ts`. Never take roles or user IDs from the request body.
- Default deny. Return 401 for a missing or invalid token and 403 for a valid token without the role. Each route needs an explicit check.

### 5e. Existing deployments

Realm import runs only when Keycloak starts on an empty database. On a running stack, a change to `realm.json` does not apply. Create the same clients and roles in the Keycloak admin console or with the Keycloak admin REST API, using the same values, and note in the service README that this was done by hand. Do not put admin credentials in a command or a file.

### 5f. Verify

- Get a token for a user without the role, then call the service. Expect 403 (or 401 with no token).
- Get a token for a user with the role. Expect success.
- Do not print the tokens. Check the status code only.

## Step 6: Agent-service portal card (for a service with a frontend)

Every user-facing frontend implemented as a separate service must appear as an application card on the agent-service portal at `/portal`. This does not apply to API-only services, workers, or MCP-only services.

### 6a. Determine the public application URL

- Ask the user to confirm whether the frontend should be public and to provide or confirm its public URL.
- Add the URL as `<NAME>_PUBLIC_URL` to root `.env.example`, and to `.env` only with the user's value.
- If the service is served under `APP_PUBLIC_URL` instead of a separate hostname, use that existing URL plus the nginx path, as BookStack and Docling do. Do not invent a host or path.
- Add nginx routing in the root `nginx/` config only after approval. No frontend should be exposed through an undeclared or unapproved route.
- The card must disappear cleanly when `<NAME>_PUBLIC_URL` is unset; do not show a broken link.

### 6b. Add the portal host card

Update `agent-service/lib/portal/links.ts`:

```ts
const candidates = [
  // existing cards
  { ...t.hosts.<name>, href: publicUrl("<NAME>_PUBLIC_URL") },
];
```

For a frontend served under the app host, use the existing `appUrl()` helper and the approved nginx path instead:

```ts
{ ...t.hosts.<name>, href: app ? `${app}/<name>/` : undefined },
```

Update `agent-service/lib/i18n/messages.ts` with the card title and description in both `en` and `zh-TW`:

```ts
hosts: {
  // existing hosts
  <name>: { title: "<Application title>", description: "<Short user-facing description.>" },
}
```

Keep the locale keys identical. TypeScript must compile if a key is missing in either locale.

### 6c. Verify

- Open `https://app.<host>/portal` while signed in.
- Confirm the card title, description, and link are correct.
- Confirm clicking the card reaches the frontend.
- Unset or omit `<NAME>_PUBLIC_URL` in a dev check and confirm the card is hidden.
- In both English and Traditional Chinese, confirm the card text renders correctly.
- Do not add the card for an API-only or MCP-only service.

### 6d. Root file changes

For a frontend card, changes to these root files are part of the implementation:

- `.env.example`: add `<NAME>_PUBLIC_URL` if it is a separate public URL.
- `agent-service/lib/portal/links.ts`
- `agent-service/lib/i18n/messages.ts`
- `nginx/` and public URL configuration, only when the user approved the route.

Never read or print `.env`. Stage these root files by name if and only if they were changed.

## Step 7: Scheduled tasks (when the service schedules work)

Do this step when the service must run something later or on a repeat: reminders, a delayed job, a periodic sync. A request that runs now, with no delay, needs none of it.

Scheduled work must survive a restart, so it lives in a database table, not in memory. agent-service already does this with `scheduled_reminders` (`agent-service/lib/scheduler/store.ts`, worker in `lib/scheduler/worker.ts`). Follow the same design.

### 7a. Table

- Use one shared table, `scheduled_tasks`, for every service's scheduled work. Do not create a table per service. The shared pgvector database (the one `AGENT_DATABASE_URL` points at) holds it, so there is one place for backups, access, and the due-task query.
- Each row names the service that owns it in a `service` column (the service's `<name>`). Every query filters by `service` as well as `owner`, so one service never claims another service's tasks.
- The first service to need it creates the table. Every service runs the same idempotent setup on start: `CREATE TABLE IF NOT EXISTS`, then `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` for any column it needs, then `CREATE INDEX IF NOT EXISTS`. Safe to run on every start, with no separate migration step.
- Minimum columns:

  ```sql
  CREATE TABLE IF NOT EXISTS scheduled_tasks (
    id             bigserial   PRIMARY KEY,
    service        text        NOT NULL,   -- the service that runs the task, e.g. 'line'
    owner          text        NOT NULL,   -- Keycloak sub of the user who scheduled it
    payload        text        NOT NULL,   -- what to do (text or JSON), kept as data, never code
    run_at         timestamptz NOT NULL,
    status         text        NOT NULL DEFAULT 'pending',
    created_at     timestamptz NOT NULL DEFAULT now(),
    claimed_at     timestamptz,
    fired_at       timestamptz,
    last_error     text
  );
  CREATE INDEX IF NOT EXISTS scheduled_tasks_due   ON scheduled_tasks (status, run_at);
  CREATE INDEX IF NOT EXISTS scheduled_tasks_owner ON scheduled_tasks (service, owner, status);
  ```

  Add a column for each piece of delivery context a service needs (for example, `chat_id` or `reply_to`), with `ADD COLUMN IF NOT EXISTS`. Columns that only one service uses are fine to add; keep them nullable so other services' rows stay valid.
- agent-service's `scheduled_reminders` table is a separate table from this one. Moving it into `scheduled_tasks` is a separate change, and it needs the user's approval.

### 7b. Status flow

- `pending` (waiting), `firing` (claimed by the worker), `done`, `failed` (with `last_error`), `cancelled` (by its owner).
- Claim due rows with `SELECT ... WHERE status = 'pending' AND run_at <= now() ORDER BY run_at LIMIT $n FOR UPDATE SKIP LOCKED`, then set `firing` and `claimed_at` in the same transaction. SKIP LOCKED keeps two workers from taking the same row.
- A row stuck in `firing` past a stale interval (agent-service uses 10 minutes) goes back to pending. The process may have died mid-delivery.
- Transient errors (service down, network, 5xx) set the row back to `pending`. Permanent errors (for example, the target was deleted) set `failed` with `last_error`.
- If a side effect has already happened (a model answer was saved, a message was sent), do not release the row. Record the outcome and mark it done. A retry would repeat the effect. agent-service does this for the LINE push.

### 7c. Ownership

- Every owner-facing query filters by `owner` (taken from the verified token's `sub`, Step 5) and by `service`. Never take the owner from the request body.
- An owner can list and cancel only their own rows. Cancel is `UPDATE ... SET status = 'cancelled' WHERE id = $1 AND owner = $2 AND status = 'pending'`.
- Cap how many pending tasks one owner can queue (agent-service counts pending rows per owner before insert).

### 7d. Worker

- Run the tick in the service process with `node-cron` (every 30 seconds, as agent-service does), started once per process. Guard against hot reloads with a `globalThis` flag.
- `noOverlap: true` on the cron task, so a slow tick does not stack.
- The assumption is a single replica. If the service ever runs more than one, `SKIP LOCKED` keeps the claims safe, but stale-claim handling still needs care.
- Log skipped ticks at most once per interval, so a missing config does not flood the logs.

### 7e. Verify

- Schedule a task a few seconds ahead. Check that the row goes `pending`, then `firing`, then `done` (or `failed` with a reason).
- Cancel a pending task as its owner, then check that the worker skips it.
- Restart the service while a task is pending. It must still run after the restart.
- Try to read or cancel another owner's task. Expect no result.

## Step 8: Dockerfile

Two targets, the same shape as `agent-service/Dockerfile`:

- `dev`: installs all dependencies and runs the dev server with hot reload. Source is bind-mounted.
- `runner`: a production build, with only runtime dependencies and `USER` set to a non-root user.

Keep `node_modules` inside the container. The dev override uses a named volume for it. For any new package, install it in the container with `docker compose ... exec <name> npm install <pkg>` and then restart the service, the same rule as agent-service.

Do not run `npm install` on the host. It creates a second `node_modules` that the container does not use.

## Step 9: Env files

- `env/.env.<name>.example`: every variable the service reads, with placeholder values and a comment for each. Keep it tracked.
- `env/.env.dev`: only non-secret dev overrides, such as `LOG_LEVEL=debug`. Keep it tracked.
- `env/.env.<name>`: real values. The user creates it. Claude must not read or print it (see CLAUDE.md). Reference variable names only, and check them against the `.example` file.

## Step 10: Start and verify

1. Check that the root stack is running (`./start.sh prod` first). The external `backend` network must exist.
2. Confirm the approval gate in Step 1 is met.
3. Start the service:
   - `./start.sh prod <name>`: prod services only.
   - `./start.sh dev <name>`: prod compose plus the dev override, with hot reload.
4. Check logs with `docker compose --env-file .env -f services/<name>/docker-compose.yml [-f services/<name>/docker-compose.dev.yml] logs -f <name>`.
5. Confirm the models config loads (startup log, or a health endpoint that reports tiers, not keys).
6. For each tier the service uses, make one small request to confirm the model answers. Use `exec` inside the container so nothing leaves the stack unexpectedly.
7. Tests and type-checks run in the container: `docker compose ... exec <name> npm test` and `npx tsc --noEmit`.
8. If the service has access control (Step 5), run the 5f checks: no token gets 401, a token without the role gets 403, and a token with the role succeeds.
9. If the service has a frontend (Step 6), open `/portal`, confirm the application card is present and links to the correct public URL, and verify English and Traditional Chinese text.

If the stack or a required key is not available here, do not claim the service works. Say which checks ran and which did not.

## Step 11: Commit (only on success, and only when the user asks)

Commit in the service repo, not the root repo, unless the root changes (`start.sh`, root `.gitignore`) are also part of the request.

1. Check the identity with `git config user.name` and `git config user.email`. Use the configured identity. Do not set or change it.
2. Stage files by name. Do not use `git add -A` or `git add .`. Never stage `env/.env.<name>`, `env/.env.dev` if it contains secrets, or `node_modules/`.
3. Check `git status` and confirm the staged list.
4. Commit with a short imperative message, e.g. `Add <name> service scaffold`.
5. Do not add a `Co-Authored-By` trailer, a "Generated with Claude Code" footer, or any agent attribution. The project CLAUDE.md forbids these.
6. Do not push. Pushing needs the user's go-ahead.

## Root repo changes this skill makes

When the service is first set up, these root files change. Keep them in one commit, and only when the user asks:

- `start.sh`: accepts `[prod|dev] [service]`. Already done.
- `.gitignore`: ignores `services/*/`. Already done.
- `keycloak/realm.json` and `env/.env.keycloak.example` (Step 5), when the service has access control. These are root files, so stage them in a root commit, separate from the service repo's commit. Stage only the lines you changed.
- An nginx route, when the service has a public URL. This needs the user's approval, the same as the rest of the root.
- The application portal card (Step 6), for a service with a frontend: `.env.example`, `agent-service/lib/portal/links.ts`, and `agent-service/lib/i18n/messages.ts`, plus any approved nginx changes.

Nothing else in the root changes unless the user approves it. Do not edit root `docker-compose*.yml` to add a service. A service stays in its own compose file.

## Don'ts

- Don't add `ports:` to any compose file. Only nginx publishes ports.
- Keep the real root `models.json` gitignored because it contains API keys. Never put its real keys in the tracked example, compose files, code, or commits.
- Don't have the service read or print `env/.env.<name>` or `.env` during setup.
- Don't add services to the root compose files. Keep them in `services/<name>/`.
- Don't restart containers for code changes in dev. Hot reload picks them up. Restart only after installing a package, or after changing `models.json` or env values.
- Don't leave a user-facing service without an access check. Verify the token and the role on every route, and default to deny (Step 5).
- Don't write Keycloak client secrets into `realm.json` or any file in git. Use the `${...}` placeholder and the env file.
- Don't keep scheduled tasks only in memory. They must be in a table so a restart does not lose them (Step 7).
- Don't omit the `/portal` application card for a user-facing frontend. API-only and MCP-only services do not get a card.
- Don't take a task's owner from the request body. Use the verified token's `sub`, and filter every owner query by it.
- Don't commit or push without the user asking.
