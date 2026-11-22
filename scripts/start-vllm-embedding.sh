#!/usr/bin/env bash
# Start a vLLM OpenAI-compatible embedding server for Qwen/Qwen3-Embedding-0.6B with plain `docker run`.
#   ./scripts/start-vllm-embedding.sh
#
# The container joins the root stack's backend network with the alias "vllm-embedding", so other
# containers reach it at http://vllm-embedding:8000/v1 (POST /v1/embeddings). No ports are published.
#
# Environment overrides:
#   VLLM_IMAGE            default vllm/vllm-openai:latest
#   VLLM_GPUS             value for --gpus (default "all"). Empty string = no GPU flag (CPU).
#   VLLM_GPU_MEM_UTIL     fraction of GPU memory vLLM may use (default 0.10). Keep it low when the
#                         host vLLM chat server shares the same GPU.
#   VLLM_MAX_MODEL_LEN    max sequence length (default 8192)
set -euo pipefail
cd "$(dirname "$0")/.."

NAME=private-ai-stack-vllm-embedding
IMAGE="${VLLM_IMAGE:-vllm/vllm-openai:latest}"
NETWORK=private-ai-stack_backend        # root stack network
VOLUME=private-ai-stack_hf_cache        # Hugging Face model cache, kept across restarts
MODEL=Qwen/Qwen3-Embedding-0.6B
GPUS="${VLLM_GPUS-all}"
GPU_MEM_UTIL="${VLLM_GPU_MEM_UTIL:-0.10}"
MAX_MODEL_LEN="${VLLM_MAX_MODEL_LEN:-8192}"

docker network inspect "$NETWORK" >/dev/null 2>&1 \
  || { echo "network $NETWORK not found. Start the root stack first." >&2; exit 1; }

gpu_args=()
[ -n "$GPUS" ] && gpu_args=(--gpus "$GPUS")

# Replace an earlier run of this container.
docker rm -f "$NAME" >/dev/null 2>&1 || true

echo "==> Starting $NAME ($MODEL)"
docker run -d \
  --name "$NAME" \
  --network "$NETWORK" \
  --network-alias vllm-embedding \
  "${gpu_args[@]}" \
  --ipc=host \
  --restart unless-stopped \
  -v "$VOLUME":/root/.cache/huggingface \
  "$IMAGE" \
  --model "$MODEL" \
  --task embed \
  --host 0.0.0.0 \
  --port 8000 \
  --gpu-memory-utilization "$GPU_MEM_UTIL" \
  --max-model-len "$MAX_MODEL_LEN"

docker ps --filter "name=^${NAME}$" --format 'table {{.Names}}\t{{.Status}}'
