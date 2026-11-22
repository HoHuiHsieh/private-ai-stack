#!/usr/bin/env bash
# Start Speaches (faster-whisper) with plain `docker run`, outside compose.
#   ./scripts/start-whisper.sh
#
# The container joins the root stack's backend network with the alias "whisper", so
# agent-service (WHISPER_URL) and Open WebUI still reach it at http://whisper:8000.
# No ports are published. Settings come from env/.env.whisper.
#
# Environment overrides:
#   WHISPER_GPUS   value for --gpus (default "all"). Set it to an empty string on a CPU-only host.
set -euo pipefail
cd "$(dirname "$0")/.."

NAME=private-ai-stack-whisper
IMAGE=ghcr.io/speaches-ai/speaches:latest-cuda
NETWORK=private-ai-stack_backend        # root stack network (project "private-ai-stack" + "_backend")
VOLUME=private-ai-stack_whisper_models  # downloaded models, kept across restarts
ENV_FILE=env/.env.whisper
GPUS="${WHISPER_GPUS-all}"

[ -f "$ENV_FILE" ] || { echo "$ENV_FILE not found" >&2; exit 1; }
docker network inspect "$NETWORK" >/dev/null 2>&1 \
  || { echo "network $NETWORK not found. Start the root stack first." >&2; exit 1; }

gpu_args=()
[ -n "$GPUS" ] && gpu_args=(--gpus "$GPUS")

# Replace an earlier run of this container.
docker rm -f "$NAME" >/dev/null 2>&1 || true

echo "==> Starting $NAME"
docker run -d \
  --name "$NAME" \
  --network "$NETWORK" \
  --network-alias whisper \
  "${gpu_args[@]}" \
  --restart unless-stopped \
  --env-file "$ENV_FILE" \
  -v "$VOLUME":/home/ubuntu/.cache/huggingface \
  "$IMAGE"

docker ps --filter "name=^${NAME}$" --format 'table {{.Names}}\t{{.Status}}'
