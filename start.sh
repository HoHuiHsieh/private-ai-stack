#!/usr/bin/env bash
# Build and start the stack.
#   ./start.sh          # prod (default)
#   ./start.sh prod
#   ./start.sh dev      # agent-service in dev mode (hot reload)
set -euo pipefail
cd "$(dirname "$0")"

mode="${1:-prod}"
case "$mode" in
  prod) files=(-f docker-compose.yml) ;;
  dev)  files=(-f docker-compose.yml -f docker-compose.dev.yml) ;;
  *)    echo "Usage: $0 [prod|dev]" >&2; exit 1 ;;
esac

[ -f .env ] || { echo ".env not found" >&2; exit 1; }
[ "$mode" = dev ] && [ ! -f env/.env.dev ] && { echo "env/.env.dev not found" >&2; exit 1; }

echo "==> Starting in $mode mode"
docker compose "${files[@]}" up -d --build --remove-orphans
docker compose "${files[@]}" ps
