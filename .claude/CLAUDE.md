# private-ai-stack

Self-hosted AI stack: Keycloak (SSO), Open WebUI, pgvector, agent-service (Next.js + MUI + LangGraph), nginx reverse proxy with a self-signed cert. Everything runs under Docker Compose.

## Layout
- `docker-compose.yml`: base (prod) stack. Shared config comes from `.env`; each service also loads its own `env/.env.<service>` (see `env_file`).
- `docker-compose.dev.yml`: dev override. Only `agent-service` changes: dev target, `npm run dev`, bind-mounted source. Loads `.env`, then `env/.env.agent-service`, then `env/.env.dev`.
- `env/`: per-service env files (`.env.<service>`), dev overrides (`.env.dev`), and `*.example` templates.
- `start.sh [prod|dev]`: build and start.
- `agent-service/`: Next.js app (App Router, MUI, LangGraph).
- `nginx/`, `keycloak/`, `postgres/`, `certs/`: supporting config.

Only nginx publishes ports (80/443). Do not add `ports:` to any service. Reach services through `https://app.<host>` etc.

## Developing agent-service
- Start dev: `./start.sh dev`. Logs: `docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f agent-service`.
- **Hot reload is on.** Source is bind-mounted, so edits to `agent-service/` take effect without a restart. Do not restart the container for code changes.
- **Run all npm commands in the container, not on the host.** Use:
  `docker compose -f docker-compose.yml -f docker-compose.dev.yml exec agent-service npm <args>`
  The same pattern works for `npx`, for example `npx tsc --noEmit`.
- **Installing a new module** (`npm install <pkg>`) is the only case that needs a restart. `node_modules` is a named volume. After the install, run:
  `docker compose -f docker-compose.yml -f docker-compose.dev.yml restart agent-service`
- `package.json` and `package-lock.json` are written through the bind mount, so installs persist in the repo.
- Do not run `npm install` on the host. It would create a second `node_modules` that the container does not use.

## Conventions
- Never read or print `.env` or any file under `env/` except `*.example` and `env/.env.dev` (which holds only non-secret dev overrides). They hold secrets. Reference variable names only.
- **Config goes in env files, not compose files.** When a service needs a new variable, add it to `.env` (shared) or `env/.env.<service>` (service-specific), mirror it in `env/.env.dev` for dev if it differs, update the matching `env/*.example`, and reference it through `env_file`. Don't add `environment:` entries or literal values to `docker-compose*.yml`. Compose `${VAR}` interpolation for hostnames is the only exception.
- Keep Node dependencies in `agent-service/package.json`. Don't add them to the root.
- Don't commit `.env`, `env/*` (except `*.example` and `env/.env.dev`), `certs/*`, or `node_modules/`. See `.gitignore`.
- **Timezone: Asia/Taipei.** Use it for container and app time settings: `date.timezone` in `services/bookstack/php-local.ini`, and `TZ` in `services/bookstack/env/.env.bookstack`. Keep them in sync with this rule.
- **Commit identity:** Commit only with the configured git identity (`git config user.name` / `git config user.email`). Never commit as an AI agent: don't set agent or Claude names or emails, don't add `Co-Authored-By` trailers, and don't add "Generated with Claude Code" footers.
