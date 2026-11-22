#!/usr/bin/env bash
# Build and start the stack, or a single service repo under services/<name>/.
#   ./start.sh                  # root stack, prod (default)
#   ./start.sh prod             # root stack, prod
#   ./start.sh dev              # root stack, agent-service in dev mode (hot reload)
#   ./start.sh prod <service>   # services/<service>/docker-compose.yml
#   ./start.sh dev <service>    # services/<service>/docker-compose.yml + docker-compose.dev.yml
set -euo pipefail
cd "$(dirname "$0")"

mode="${1:-prod}"
service="${2:-}"

case "$mode" in
  prod|dev) ;;
  *) echo "Usage: $0 [prod|dev] [service]" >&2; exit 1 ;;
esac

[ -f .env ] || { echo ".env not found" >&2; exit 1; }

if [ -z "$service" ]; then
  case "$mode" in
    prod) files=(-f docker-compose.yml) ;;
    dev)  files=(-f docker-compose.yml -f docker-compose.dev.yml) ;;
  esac
  [ "$mode" = dev ] && [ ! -f env/.env.dev ] && { echo "env/.env.dev not found" >&2; exit 1; }
  label="stack"
else
  [[ "$service" =~ ^[a-z0-9][a-z0-9-]*$ ]] || { echo "Invalid service name: $service" >&2; exit 1; }
  dir="services/$service"
  [ -f "$dir/docker-compose.yml" ] || { echo "$dir/docker-compose.yml not found" >&2; exit 1; }
  # --env-file keeps ${VAR} interpolation on the root .env; env_file: entries in the service compose load its own env.
  files=(--env-file .env -f "$dir/docker-compose.yml")
  if [ "$mode" = dev ]; then
    [ -f "$dir/docker-compose.dev.yml" ] || { echo "$dir/docker-compose.dev.yml not found" >&2; exit 1; }
    files+=(-f "$dir/docker-compose.dev.yml")
  fi
  label="service $service"
fi

echo "==> Starting $label in $mode mode"
docker compose "${files[@]}" up -d --build --remove-orphans
docker compose "${files[@]}" ps
