---
name: deploy-bare-metal
description: Deploy private-ai-stack (Docker Compose) on a bare-metal or fresh Linux server, from host prerequisites through verification. Use when asked to install, set up, deploy, or bring up this stack on a physical server, a new host, or a clean machine.
---

# Deploy private-ai-stack on bare metal

Goal: a fresh Linux server running the stack, with every service healthy and reachable at the five public
hostnames. This skill is self-contained. Each service's env values come from that service's own skill.

## Layout

- **Root stack** (`docker-compose.yml`, `./start.sh`): `certs`, `pgvector`, `keycloak`, `open-webui`,
  `agent-service`, `open-terminal`, `nginx`. It creates the `backend` network.
- **Service repos** (`services/<name>/`, separate git repos, `./start.sh prod <name>`): `bookstack`, `docling`,
  `line`, `vllm-embedding`, `whisper`. Start them only after the root stack is up.
- Ollama is gone. Do not ask for Ollama values.

## Ground rules

- **Confirm the target first:** host, distro, and the system changes (packages, Docker, NVIDIA toolkit,
  firewall, `docker` group). No `sudo` before a yes.
- **Never read secrets.** Do not open `.env` or `env/.env.*` (root or `services/*/env/`), except `*.example` and
  `env/.env.dev`. Never print secret values. Write generated values straight into files; show variable names only.
- **Do not change the stack's shape.** No `ports:`, no new services, no literal values in compose files.
- **Ask before anything destructive:** `docker compose down -v`, `docker system prune`, removing volumes, images,
  or `certs/`.
- **Do not run npm on the host.** Run it in the container.
- **Report faithfully.** On failure, show the exact error and stop that step. Do not call a service healthy until
  `docker compose ps` says so.

## Step 1: Inspect the host (read-only)

```sh
cat /etc/os-release; uname -m; nproc; free -h; df -h /
nvidia-smi                                  # GPU and driver present?
docker --version; docker compose version
sudo ss -ltnp | grep -E ':(80|443)\s'      # must print nothing
id -u; id -g; groups                        # PUID / PGID for BookStack
```

Stop if the distro is not Debian or Ubuntu. If ports 80 or 443 are taken, identify the process and ask. Do not kill it.

## Step 2: Docker Engine and Compose (Debian or Ubuntu)

Skip if `docker compose version` works. Otherwise install from Docker's apt repository:

```sh
sudo apt-get update && sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings && . /etc/os-release
sudo curl -fsSL "https://download.docker.com/linux/$ID/gpg" -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker && sudo usermod -aG docker "$USER"
```

The `docker` group applies at next login. Until then use `sudo`, or `sg docker -c '<command>'`. Tell the user.

## Step 3: GPU support (only if `nvidia-smi` works)

Docling, Whisper, and vLLM embedding reserve GPUs. Install the NVIDIA Container Toolkit:

```sh
curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | sudo gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
curl -s -L https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list \
  | sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' \
  | sudo tee /etc/apt/sources.list.d/nvidia-container-toolkit.list
sudo apt-get update && sudo apt-get install -y nvidia-container-toolkit
sudo nvidia-ctk runtime configure --runtime=docker && sudo systemctl restart docker
docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubuntu22.04 nvidia-smi
```

No GPU: stop and ask how to proceed. Do not edit the GPU reservations out of compose files without approval.
Services without a GPU (`agent-service`, `bookstack`, `line`) are unaffected.

## Step 4: Firewall (ask first)

If `ufw` is active, with approval only: `sudo ufw allow 80/tcp` and `sudo ufw allow 443/tcp`. Never disable it.

## Step 5: Get the code

```sh
git clone --recurse-submodules https://github.com/HoHuiHsieh/private-ai-stack.git
cd private-ai-stack
```

Service repos under `services/` are registered as Git submodules. After an existing root checkout is
pulled, run `git submodule update --init --recursive`. Confirm each service the user wants exists before
starting it. Do not change the git identity.

## Step 6: Create and fill the env files

1. **Copy the templates** from the repo root. Do not copy `env/.env.dev`:

   ```sh
   cp .env.example .env
   for f in env/.env.*.example; do cp "$f" "${f%.example}"; done
   ```

   For each service in use, copy `services/<name>/env/*.example` the same way. Then follow that service's own
   deploy skill for its values and bring-up, from `services/<name>/.claude/skills/deploy-bare-metal/SKILL.md`
   (Claude Code) or `services/<name>/.github/skills/deploy-bare-metal/SKILL.md` (Copilot). Its values take precedence.

2. **Ask the user** (one batch):
   - Hostnames: sslip.io (`hostname -I`, then `<name>.<IP-with-dashes>.sslip.io`, confirmed against the IP the
     browser uses) or their own DNS names for the five hosts.
   - **You** values: `KC_BOOTSTRAP_ADMIN_USERNAME`, `OAUTH_ALLOWED_ROLES`, `OAUTH_ADMIN_ROLES`, the LLM endpoint
     (`OPENAI_API_BASE_URL` / `LLM_BASE_URL`), `LLM_MODEL`, and whether to run LINE.
   - API keys (`OPENAI_API_KEY`, `LLM_API_KEY`, `NGROK_AUTHTOKEN`): the user types them into the file, not chat.
   - DGX Spark: the model runs in NVIDIA Sync Model Launcher with network access set to **LAN**, not Localhost.
     The user copies the endpoint and model ID from Sync.
   - The hostnames must resolve to this host (DNS, `/etc/hosts`, or sslip.io) before the stack starts.
   - The NCBI contact email is not an env value. The user enters it later through the `set_ncbi_contact_email` form.

3. **Write generated values with a helper that prints nothing:**

   ```sh
   set_val() { sed -i "s|^$2=.*|$2=$3|" "$1"; }   # set_val <file> <KEY> <value>
   set_val env/.env.pgvector POSTGRES_PASSWORD "$(openssl rand -hex 32)"
   ```

   Random secrets: `openssl rand -hex 32`. `APP_KEY`: `base64:$(openssl rand -base64 32)`. `SECRETS_ENCRYPTION_KEY`:
   64 hex characters. For "same as" pairs, write one generated value to every file that needs it, without echoing it.

4. **List empty values by name only:**

   ```sh
   grep -HE '^[A-Z_0-9]+=$' .env $(ls env/.env.* services/*/env/.env.* 2>/dev/null | grep -v example | grep -v '\.dev$')
   ```

   Every line must be a "You" value the user has not supplied yet. Do not print the rest. `NGROK_AUTHTOKEN`
   and the optional services can stay empty.

5. **Check:** `Asia/Taipei` timezone, and `OPEN_WEBUI_URL=http://open-webui:3000`.

### Root stack values

"You" comes from the user (step 2). "Agent" is generated or derived.

- **`.env`:** the hostnames. `BOOKSTACK_HOST` and `DOCLING_HOST` stay set (the certificate and an alias use them).
  `CHAT_PUBLIC_URL` = `https://<CHAT_HOST>`, `APP_PUBLIC_URL` = `https://<APP_HOST>`,
  `BOOKSTACK_PUBLIC_URL` = `https://<APP_HOST>/bookstack`, `DOCLING_PUBLIC_URL` = `https://<APP_HOST>/docling`.
  `CERT_DAYS=365`, `NGINX_ENVSUBST_FILTER=^(AUTH|CHAT|APP|BOOKSTACK|DOCLING)_HOST$`, and the three `*CA*`
  variables are `/certs/ca-bundle.crt`.
- **`env/.env.pgvector`:** `POSTGRES_USER=stack`, `POSTGRES_DB=postgres`, `POSTGRES_PASSWORD` (random). Databases:
  `keycloak`, `openwebui`, `agent`, `vector`. URLs: `postgresql://<user>:<password>@pgvector:5432/<db>`.
- **`env/.env.keycloak`:** You: `KC_BOOTSTRAP_ADMIN_USERNAME`. Agent: `KC_BOOTSTRAP_ADMIN_PASSWORD`. `KC_DB_*` use the
  `POSTGRES_*` values. `KC_HOSTNAME` = `AUTH_HOST`, `KC_HTTP_ENABLED=true`, `KC_PROXY_HEADERS=xforwarded`,
  `KC_HEALTH_ENABLED=true`, `KC_REALM=ai-stack`. Clients `openwebui`, `agent-service`, `bookstack`, each with a random
  secret copied into its service file. The realm imports only on an empty database, so set these first.
- **`env/.env.open-webui`:** `WEBUI_SECRET_KEY` (random). OIDC follows the Keycloak client. `WEBUI_URL` = `CHAT_PUBLIC_URL`.
  `ENABLE_LOGIN_FORM=false`, `ENABLE_OAUTH_SIGNUP=true`. You: `OAUTH_ALLOWED_ROLES`, `OAUTH_ADMIN_ROLES`,
  `OPENAI_API_BASE_URL`, `OPENAI_API_KEY`. RAG: `RAG_EMBEDDING_ENGINE=openai`,
  `RAG_EMBEDDING_MODEL=Qwen/Qwen3-Embedding-0.6B`, `RAG_OPENAI_API_BASE_URL=http://vllm-embedding:8000/v1`.
- **`env/.env.agent-service`:** Agent: `AUTH_SECRET`, `SESSION_SECRET`, `SECRETS_ENCRYPTION_KEY`. `OIDC_ISSUER` =
  `https://<AUTH_HOST>/realms/ai-stack`. You: `LLM_BASE_URL` and `LLM_API_KEY` (same as the Open WebUI values), `LLM_MODEL`
  (from `GET <endpoint>/models`). `OPEN_WEBUI_URL=http://open-webui:3000`, `DOCLING_API_URL=http://docling:5001`.
  Numeric NCBI, OpenFDA, and GPSS settings take the code defaults.
- **`env/.env.open-terminal`:** copy the template. Nothing is published.

## Step 7: Start the stack

Start the root stack first. It creates `backend`:

```sh
./start.sh && docker compose ps
```

Then start each service the user confirmed. A skipped service stays down, and its hostname will not work through nginx:

```sh
./start.sh prod bookstack    # also: docling, line, vllm-embedding, whisper
docker compose --env-file .env -f services/<name>/docker-compose.yml ps
```

The first run is slow: it builds `agent-service`, pulls images, and downloads the embedding model in `vllm-embedding`.
Whisper downloads its model on the first request. Watch unhealthy services:

```sh
docker compose logs --tail=100 <service>                                                       # root stack
docker compose --env-file .env -f services/<name>/docker-compose.yml logs --tail=100 <service>   # service repo
```

Fix the cause, then rerun the same `./start.sh`. Common causes:

- `private-ai-stack_backend` not found: start the root stack first.
- GPU service fails: the toolkit is not set up for Docker (Step 3).
- Ports 80 or 443 in use: stop the other web server. Only nginx publishes ports.
- Keycloak ignores `realm.json`: the import runs only on an empty database.
- Sign-in loop or "invalid redirect": a hostname or client secret differs across `.env`, `env/`, and the Keycloak client.
- Certificate missing a hostname: delete `certs/tls.crt` and `certs/tls.key`, then rerun `./start.sh`.
- Env change has no effect: rerun `./start.sh` so Compose recreates the containers.

`certs` is one-shot and should exit 0. `ngrok` exits without an authtoken, which is fine.

## Step 8: Verify

The certificate is self-signed, so pass `-k`:

```sh
curl -sk -o /dev/null -w '%{http_code}\n' "https://$AUTH_HOST/realms/ai-stack/.well-known/openid-configuration"
```

Check the other four hostnames the same way. Expect `200` or a redirect to sign-in. Report the actual codes.
BookStack and Docling only work when their services run. Report a skipped service as skipped, not as a failure.
Confirm `running` or `healthy` in `docker compose ps` for the root stack and each started service.

Then hand off to the user: create the Keycloak user (`https://<AUTH_HOST>/admin/`, bootstrap admin, **ai-stack** realm,
user with **Email verified**) and test the LLM endpoint from Open WebUI.

## Step 8b: BookStack admin (only with explicit confirmation)

This is a privilege change. Do it only after the user confirms each item in this session. Earlier approval does not carry over.

1. Collect the admin's email, display name, and Keycloak user ID (the **ai-stack** realm, **Users**, the person's **ID**).
   The user must have created that Keycloak user first.
2. Show the email, name, and ID, and say the command grants full BookStack admin rights. Wait for a yes.
3. Run from the repo root. Follow `services/bookstack/ADMIN_SETUP.md` section 2. Discard stdout, since it may print a password:

   ```sh
   docker compose -f services/bookstack/docker-compose.yml exec bookstack php artisan bookstack:create-admin \
     --email="<email>" --name="<display name>" --external-auth-id="<keycloak-user-id>" \
     --generate-password --no-interaction >/dev/null
   ```

   If the account already exists, stop, show the user section 3 of the guide, and ask how to proceed.
4. Report success or failure with the exit code. Never show the generated password. Tell the user to sign in with the Keycloak button.

## Step 9: Bare-metal operations

- **Boot:** Docker is enabled in Step 2 and services use `restart: unless-stopped`. Offer a reboot test only with approval.
  After a reboot, the root stack must come up before the services.
- **Back up** the data volumes: root `pgdata`, `openwebui_data`, `openterminal_data`; service `mariadb_data`,
  `bookstack_config`, `hf_cache`, `whisper_models`. Run `docker volume ls` for the exact, prefixed names. Also back up
  `.env`, `env/.env.*`, `services/*/env/.env.*`, and `certs/`. Losing `SECRETS_ENCRYPTION_KEY` makes stored secrets unreadable.
- Keep the bootstrap admin password in the user's password manager, not on the server or in chat.

## Done when

- `docker compose ps` shows every long-running service `running` or `healthy`, and one-shot services exited 0,
  for the root stack and each started service.
- All five hostnames return the expected response. Skipped services are reported as skipped.
- The user knows which values are still theirs (Keycloak user, LINE webhook, API keys). BookStack admin is done only
  if step 8b was confirmed, with its exit code reported.

End with a short report: what was installed, which services started, which values the agent filled, which the user
set, and what is left.
