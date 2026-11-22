---
name: implement-service
description: Scaffold a new service with its own git repo under services/<name>/, prod and dev compose files, and a models.json that configures tiered LLM, VLM, embedding and audio models from several sources (OpenAI, Anthropic, Ollama, vLLM, ...). Use when asked to implement, add, or scaffold a service that should run via ./start.sh prod|dev <service>.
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
├── models.json                 # tiered model config, bind-mounted read-only (see below)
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

`models.json` is tracked. It holds no secrets (only environment variable names), so commit it.

## Step 3: `models.json` (tiered model configuration)

`models.json` sits at the service root. The compose file bind-mounts it read-only into the container at `/app/config/models.json`, the same way `openwebui/line-bot-tools.json` is mounted into agent-service. The service reads it at startup. Restart the service to apply changes.

### Schema

```json
{
  "version": 1,
  "sources": {
    "openai": {
      "type": "openai",
      "baseUrl": "https://api.openai.com/v1",
      "apiKeyEnv": "OPENAI_API_KEY"
    },
    "anthropic": {
      "type": "anthropic",
      "baseUrl": "https://api.anthropic.com",
      "apiKeyEnv": "ANTHROPIC_API_KEY"
    },
    "local-ollama": {
      "type": "ollama",
      "baseUrl": "http://ollama:11434"
    },
    "local-vllm": {
      "type": "openai-compatible",
      "baseUrl": "http://host.docker.internal:8000/v1",
      "apiKeyEnv": "VLLM_API_KEY"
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
- **Secrets never go in `models.json`.** `apiKeyEnv` names an environment variable. The value lives in `env/.env.<name>`, which the compose file loads through `env_file`. Omit `apiKeyEnv` when the source needs no key.
- **Validate at startup.** The loader must check: `version === 1`; every category and tier is well-formed; every `source` exists; every `apiKeyEnv` variable is set (fail with the variable name, never its value); tier names are unique within a category.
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
      - ./models.json:/app/config/models.json:ro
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

## Step 5: Dockerfile

Two targets, the same shape as `agent-service/Dockerfile`:

- `dev`: installs all dependencies and runs the dev server with hot reload. Source is bind-mounted.
- `runner`: a production build, with only runtime dependencies and `USER` set to a non-root user.

Keep `node_modules` inside the container. The dev override uses a named volume for it. For any new package, install it in the container with `docker compose ... exec <name> npm install <pkg>` and then restart the service, the same rule as agent-service.

Do not run `npm install` on the host. It creates a second `node_modules` that the container does not use.

## Step 6: Env files

- `env/.env.<name>.example`: every variable the service reads, with placeholder values and a comment for each. Keep it tracked.
- `env/.env.dev`: only non-secret dev overrides, such as `LOG_LEVEL=debug`. Keep it tracked.
- `env/.env.<name>`: real values. The user creates it. Claude must not read or print it (see CLAUDE.md). Reference variable names only, and check them against the `.example` file.

## Step 7: Start and verify

1. Check that the root stack is running (`./start.sh prod` first). The external `backend` network must exist.
2. Confirm the approval gate in Step 1 is met.
3. Start the service:
   - `./start.sh prod <name>`: prod services only.
   - `./start.sh dev <name>`: prod compose plus the dev override, with hot reload.
4. Check logs with `docker compose --env-file .env -f services/<name>/docker-compose.yml [-f services/<name>/docker-compose.dev.yml] logs -f <name>`.
5. Confirm the models config loads (startup log, or a health endpoint that reports tiers, not keys).
6. For each tier the service uses, make one small request to confirm the model answers. Use `exec` inside the container so nothing leaves the stack unexpectedly.
7. Tests and type-checks run in the container: `docker compose ... exec <name> npm test` and `npx tsc --noEmit`.

If the stack or a required key is not available here, do not claim the service works. Say which checks ran and which did not.

## Step 8: Commit (only on success, and only when the user asks)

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

Nothing else in the root changes unless the user approves it (for example, an nginx route). Do not edit root `docker-compose*.yml` to add a service. A service stays in its own compose file.

## Don'ts

- Don't add `ports:` to any compose file. Only nginx publishes ports.
- Don't put API keys, tokens, or passwords in `models.json`, compose files, or code. Use the env var named in `apiKeyEnv`.
- Don't have the service read or print `env/.env.<name>` or `.env` during setup.
- Don't add services to the root compose files. Keep them in `services/<name>/`.
- Don't restart containers for code changes in dev. Hot reload picks them up. Restart only after installing a package, or after changing `models.json` or env values.
- Don't commit or push without the user asking.
