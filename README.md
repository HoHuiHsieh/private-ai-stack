# private-ai-stack

A self-hosted AI stack that runs on one NVIDIA DGX Spark under Docker Compose. Users sign in once through
Keycloak (SSO) and then reach every service through nginx.

| Service | Purpose | Public URL (host variable) |
| --- | --- | --- |
| Keycloak | SSO / OIDC identity provider | `https://${AUTH_HOST}` |
| Open WebUI | Chat with models, RAG over pgvector | `https://${CHAT_HOST}` |
| agent-service | Next.js + MUI portal and LangGraph agents, MCP endpoints, LINE bot webhook | `https://${APP_HOST}` |
| BookStack | Documentation wiki (OIDC login only) | `https://${BOOKSTACK_HOST}` |
| Docling Serve | Document conversion (PDF/DOCX to Markdown/JSON) | `https://${DOCLING_HOST}` |
| pgvector | PostgreSQL with vector search, shared by several services | internal |
| MariaDB | Database for BookStack | internal |
| Ollama | Embedding model server for Open WebUI RAG | internal |
| Speaches (Whisper) | OpenAI-compatible speech-to-text | internal |
| ngrok | Public tunnel for the LINE webhook | outbound only |

Only nginx publishes ports (80 and 443). Every other service is reachable only on the internal
`backend` network.

## Repository layout

- `docker-compose.yml`: production stack.
- `docker-compose.dev.yml`: dev override. Runs agent-service with hot reload.
- `start.sh`: builds and starts the stack (`prod` or `dev`).
- `.env.example`: shared settings template. Copy it to `.env`.
- `env/`: per-service settings. Each `env/.env.<service>.example` is a template. `env/.env.dev` is
  the tracked dev override.
- `agent-service/`: Next.js app (App Router, MUI, LangGraph).
- `nginx/`, `keycloak/`, `postgres/`, `bookstack/`, `openwebui/`, `certs/`: supporting config.
- `doc/`: documentation. [QUICKSTART](doc/QUICKSTART.md) covers the first deployment. The operator
  guides are [BookStack admin setup](doc/bookstack-admin-setup.md) and
  [Open WebUI MCP setup](doc/mcp-open-webui-setup.md).

## Quick start

For a first deployment, follow **[doc/QUICKSTART.md](doc/QUICKSTART.md)**. In short:

```sh
cp .env.example .env                      # then fill in the values
for f in env/.env.*.example; do cp "$f" "env/$(basename "$f" .example)"; done
# edit each env/.env.<service> and replace the placeholders
./start.sh          # production
```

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

- [doc/QUICKSTART.md](doc/QUICKSTART.md): first deployment, verification, and troubleshooting.
- [doc/bookstack-admin-setup.md](doc/bookstack-admin-setup.md): create BookStack admins.
- [doc/mcp-open-webui-setup.md](doc/mcp-open-webui-setup.md): connect Open WebUI to the MCP endpoints.
