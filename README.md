# private-ai-stack

A self-hosted AI stack that runs on one NVIDIA DGX Spark under Docker Compose. Users sign in once through
Keycloak (SSO) and then reach every service through nginx.

The root stack holds the core services. Larger or self-contained services live in their own repos under
`services/<name>/`, each with its own compose files, and are started separately (see
[Service sub-projects](#service-sub-projects)).

| Service | Purpose | Public URL (host variable) |
| --- | --- | --- |
| Keycloak | SSO / OIDC identity provider | `https://${AUTH_HOST}` |
| Open WebUI | Chat with models, RAG over pgvector | `https://${CHAT_HOST}` |
| agent-service | Next.js + MUI portal, LangGraph agents, and MCP endpoints | `https://${APP_HOST}` |
| BookStack | Documentation wiki (OIDC login only), `services/bookstack` | `https://${APP_HOST}/bookstack/` |
| Docling | Document conversion (PDF/DOCX to Markdown), `services/docling` | `https://${APP_HOST}/docling/` |
| LINE bridge | LINE bot webhook and MCP, `services/line` | webhook via its ngrok tunnel; MCP at `https://${APP_HOST}/api/mcp/line` |
| pgvector | PostgreSQL with vector search, shared by several services | internal |
| open-terminal | Terminal workspace used by Open WebUI | internal |
| vLLM embedding | Embedding model server, `services/vllm-embedding` | internal |
| Speaches (Whisper) | OpenAI-compatible speech-to-text, `services/whisper` | internal |

Only nginx publishes ports (80 and 443). Every other service is reachable only on the internal
`backend` network.

## Repository layout

- `docker-compose.yml`: production root stack.
- `docker-compose.dev.yml`: dev override. Runs agent-service with hot reload.
- `start.sh`: builds and starts the root stack (`prod` or `dev`), or one service under `services/`.
- `.env.example`: shared settings template. Copy it to `.env`.
- `env/`: per-service settings. Each `env/.env.<service>.example` is a template. `env/.env.dev` is
  the tracked dev override.
- `agent-service/`: Next.js app (App Router, MUI, LangGraph).
- `services/`: sub-projects (`bookstack`, `docling`, `line`, `vllm-embedding`, `whisper`), each with its
  own README.
- `nginx/`, `keycloak/`, `postgres/`, `openwebui/`, `certs/`: supporting config.
- `QUICKSTART.md`: first deployment guide.
- `doc/`: documentation. The operator guides are [BookStack admin setup](doc/bookstack-admin-setup.md) and
  [Open WebUI MCP setup](doc/mcp-open-webui-setup.md).

## Quick start

For a first deployment, follow **[QUICKSTART.md](QUICKSTART.md)**. In short:

```sh
cp .env.example .env                      # then fill in the values
for f in env/.env.*.example; do cp "$f" "env/$(basename "$f" .example)"; done
# edit each env/.env.<service> and replace the placeholders
./start.sh          # root stack, production
```

Start a sub-project on its own (after the root stack is up):

```sh
./start.sh prod bookstack     # or: ./start.sh dev <service>
```

## Service sub-projects

Each `services/<name>/` has a `docker-compose.yml` (and `docker-compose.dev.yml` where needed). Start one with
`./start.sh [prod|dev] <name>`. See each sub-project's README for its containers, env files, and verification
steps.

## Configuration rules

- **Secrets stay out of git.** `.env`, `env/.env.*` (except the `*.example` templates and
  `env/.env.dev`), and `certs/*` are ignored by `.gitignore`.
- **Shared settings go in `.env`.** Service-specific settings go in `env/.env.<service>`, which
  `docker-compose.yml` loads through `env_file`. Compose files hold no literal values, apart from
  `${VAR}` hostname interpolation.
- **Changing a setting** means editing the env file and running `./start.sh` again. Compose
  recreates the containers whose configuration changed.

## Development

```sh
./start.sh dev
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f agent-service
```

- Source in `agent-service/` is bind-mounted, so code edits apply without a restart.
- Run npm inside the container, not on the host:
  `docker compose -f docker-compose.yml -f docker-compose.dev.yml exec agent-service npm <args>`.
- After `npm install <pkg>` inside the container, restart the service once so it picks up the new
  module.

## Further reading

- [QUICKSTART.md](QUICKSTART.md): first deployment, verification, and troubleshooting.
- [doc/bookstack-admin-setup.md](doc/bookstack-admin-setup.md): create BookStack admins.
- [doc/mcp-open-webui-setup.md](doc/mcp-open-webui-setup.md): connect Open WebUI to the MCP endpoints.
