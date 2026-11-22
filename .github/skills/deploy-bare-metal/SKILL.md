---
name: deploy-bare-metal
description: Deploy private-ai-stack (Docker Compose) on a bare-metal or fresh Linux server, from host prerequisites through verification. Use when asked to install, set up, deploy, or bring up this stack on a physical server, a new host, or a clean machine.
---

# Deploy private-ai-stack on bare metal

Goal: take a fresh Linux server to a running stack, with every service healthy and reachable at the
five public hostnames.

`doc/QUICKSTART.md` is the source of truth for the env file values (sections 3 to 8). Use its tables
and do not copy them here. This skill adds the host setup, the safety rules, and the order of work.

## Layout

The stack has two parts:

- **Root stack** (`docker-compose.yml`, started by `./start.sh`): `certs`, `pgvector`, `keycloak`,
  `open-webui`, `agent-service`, `open-terminal`, `nginx`. It creates the external `backend` network.
- **Service repos** (`services/<name>/`, each a separate git repo, started by `./start.sh prod <name>`):
  `bookstack` (with `mariadb` and `bookstack-mcp`), `docling` (with `docling-mcp`), `line` (with `ngrok`),
  `vllm-embedding`, and `whisper`. Each has its own `env/` directory. Start them only after the root
  stack is up, because they join its `backend` network.

Ollama is not in any compose file now. Do not ask for Ollama values or wait for an `ollama-pull` service.

## Ground rules

- **Confirm the target first.** Get a yes on the host (hostname or IP), the distro, and the list of
  system changes: packages, Docker, the NVIDIA toolkit, firewall rules, and the `docker` group. Do not
  run a `sudo` command before that yes.
- **Do not read secrets.** Never open `.env` or any `env/.env.*` (root or under `services/*/env/`)
  except the `*.example` templates and `env/.env.dev`. Never print a secret value. Write generated values
  straight into the files (step 6), and show only variable names.
- **Do not change the stack's shape.** Do not add `ports:` entries, services, or literal values to the
  compose files. Config goes in env files. Do not add services without approval.
- **Ask before anything destructive.** Do not run `docker compose down -v`, `docker system prune`, or
  remove volumes, images, or `certs/` without asking. Those delete data.
- **Do not run npm on the host.** The app's npm commands run inside the container.
- **Report faithfully.** If a step fails, show the exact error and stop that step. Do not claim a
  service is healthy until `docker compose ps` says so.

## Step 1: Inspect the host (read-only)

Run these and summarize the results for the user:

```sh
cat /etc/os-release; uname -m; nproc; free -h; df -h /
nvidia-smi                       # GPU and driver present?
docker --version; docker compose version
sudo ss -ltnp | grep -E ':(80|443)\s'   # must print nothing
id -u; id -g; groups            # PUID / PGID for BookStack
```

If the distro is not Debian or Ubuntu, stop and tell the user. Use the Docker and NVIDIA documentation
for that distro. Do not guess package names.

If ports 80 or 443 are taken, identify the process and ask the user what to do. Do not kill it.

## Step 2: Install Docker Engine and Compose (Debian or Ubuntu)

Skip this step if `docker compose version` already works. Otherwise install from Docker's apt repository:

```sh
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
. /etc/os-release
sudo curl -fsSL "https://download.docker.com/linux/$ID/gpg" -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
```

Adding the user to the `docker` group takes effect at the next login. Until then, run Docker with
`sudo`, or use `sg docker -c '<command>'`. Tell the user that they may need to log out and back in.

## Step 3: GPU support

Docling, Whisper, and vLLM embedding reserve NVIDIA GPUs (`services/docling`, `services/whisper`,
`services/vllm-embedding`). Do this step only when `nvidia-smi` works.

Install the NVIDIA Container Toolkit from NVIDIA's apt repository, and configure the Docker runtime:

```sh
curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | sudo gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
curl -s -L https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list \
  | sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' \
  | sudo tee /etc/apt/sources.list.d/nvidia-container-toolkit.list
sudo apt-get update && sudo apt-get install -y nvidia-container-toolkit
sudo nvidia-ctk runtime configure --runtime=docker
sudo systemctl restart docker
docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubuntu22.04 nvidia-smi
```

If there is no GPU, stop. The GPU services in `services/*/docker-compose.yml` will fail to start. Do not
edit those compose files to remove the reservations without the user's approval. Ask the user how to
proceed. Services without a GPU (for example `agent-service`, `bookstack`, `line`) are not affected.

## Step 4: Firewall (ask first)

If `ufw` is active, ask before opening ports. The approved change is:

```sh
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

Do not disable the firewall.

## Step 5: Get the code

```sh
git clone <repository-url> private-ai-stack
cd private-ai-stack
```

Service repos under `services/` are separate git repositories. Clone or copy each one the user wants, and
check that each `services/<name>/` directory exists before you start it. Do not change the git identity.

## Step 6: Create and fill the env files

Follow `doc/QUICKSTART.md` section 3 for the root stack:

1. **Copy the templates** with the command in QUICKSTART section 3. Do not copy `env/.env.dev`.
   For each service, copy its `env/.env.<name>.example` to `env/.env.<name>` in that service's directory,
   if the real file does not exist. A service with its own deploy skill (for example
   `services/whisper/.claude/skills/deploy-bare-metal/SKILL.md`) takes over its env values from there.
2. **Settle the hostnames first.** Ask whether to use sslip.io or the user's own DNS. For sslip.io, read
   the server's LAN IP (`hostname -I`) and propose `<name>.<IP with dashes>.sslip.io` for the five names.
   Get the user to confirm the IP their browser uses. For your own DNS, ask for the five names.
   Then collect the "You" values in one batch. Ask for: `KC_BOOTSTRAP_ADMIN_USERNAME`,
   `OAUTH_ALLOWED_ROLES`, `OAUTH_ADMIN_ROLES`, the LLM endpoint (`OPENAI_API_BASE_URL` / `LLM_BASE_URL`),
   `LLM_MODEL`, and whether to use LINE (LINE's `services/line/env/.env.ngrok` takes `NGROK_AUTHTOKEN`).
   The NCBI contact email is not an env value. The user enters it later through the NCBI MCP form
   (`set_ncbi_contact_email`). Ask the user to enter their own API keys (`OPENAI_API_KEY`, `LLM_API_KEY`,
   `NGROK_AUTHTOKEN`) in the file, not in chat.
   On a DGX Spark, the LLM comes from NVIDIA Sync Model Launcher. Ask the user to confirm the model is
   running with network access set to LAN (not Localhost), and to copy the endpoint and model ID from Sync.
   Ask the user to confirm that the five hostnames resolve to this host (QUICKSTART section 4). Do this
   before the stack starts.
3. **Write the "Agent" values with a helper that prints nothing.** Generated secrets go straight into
   the file. Use a helper like this:

   ```sh
   set_val() { sed -i "s|^$2=.*|$2=$3|" "$1"; }   # set_val <file> <KEY> <value>; prints nothing
   set_val env/.env.pgvector POSTGRES_PASSWORD "$(openssl rand -hex 32)"
   ```

   Use `openssl rand -hex 32` for random secrets. Use `base64:$(openssl rand -base64 32)` for
   `APP_KEY`. Make `SECRETS_ENCRYPTION_KEY` 64 characters or more. Where QUICKSTART says "Same as", set
   the second variable to the same value. Keep one generated value in a shell variable, then write it to
   each file. Do not echo it.
4. **Check which values are still empty, by name only.** Include the service env files:

   ```sh
   grep -HE '^[A-Z_0-9]+=$' .env $(ls env/.env.* services/*/env/.env.* 2>/dev/null | grep -v example | grep -v '\.dev$')
   ```

   Every line this prints must be a "You" value that the user has not supplied yet. Do not print the
   other lines. The `certs` and `NGROK_AUTHTOKEN` entries are optional. The stack starts without them.

Also in this step, check the `Asia/Taipei` timezone, and check that `OPEN_WEBUI_URL` points to
`http://open-webui:3000`.

## Step 7: Start the stack

Start the root stack first. It creates the `backend` network that the services need:

```sh
./start.sh
docker compose ps
```

Then start each service the user confirmed, one at a time. Ask which ones to run. Any service the user
skips stays down, and its hostname (for example BookStack or Docling) will not work through nginx:

```sh
./start.sh prod bookstack
./start.sh prod docling
./start.sh prod line
./start.sh prod vllm-embedding
./start.sh prod whisper
```

Check each started service with its own compose file:

```sh
docker compose --env-file .env -f services/<name>/docker-compose.yml ps
```

The first run takes a long time. It builds `agent-service`, pulls images, and downloads the embedding model
in `vllm-embedding` on start. Whisper downloads its speech model on the first request, not at start.
Watch the services that are not healthy:

```sh
docker compose logs --tail=100 <service>                                                  # root stack
docker compose --env-file .env -f services/<name>/docker-compose.yml logs --tail=100 <service>   # a service repo
```

Fix the cause, then run the same `./start.sh` command again. Compose recreates only the containers whose
config changed. Use the troubleshooting table in QUICKSTART.

`certs` is a one-shot service and should exit with code 0. `ngrok` (in `services/line`) exits without an
authtoken, and that is fine.

## Step 8: Verify

Use the user's hostnames. The certificate is self-signed, so pass `-k`:

```sh
curl -sk -o /dev/null -w '%{http_code}\n' "https://$AUTH_HOST/realms/ai-stack/.well-known/openid-configuration"
```

Check the other four hostnames the same way. Expect `200`, or a redirect to the sign-in page. Report the
actual codes. Do not assume them. The BookStack and Docling hostnames only work when those services are
running. If the user skipped one, say so instead of reporting a failure.

Also confirm that every started service is `running` or `healthy` with `docker compose ps`, for the root
stack and for each service repo from Step 7.

Then hand off to the user for the steps that need a browser: create the Keycloak user (QUICKSTART
section 7) and test the LLM endpoint from Open WebUI.

## Step 8b: BookStack admin (only with explicit confirmation)

Granting BookStack admin rights is a privilege change. Do it only when the user has confirmed each
item below in this session. Approval for an earlier deployment does not carry over.

1. **Collect the details from the user.** Ask for the admin's email, display name, and Keycloak user
   ID. The user copies the ID from the Keycloak admin console (**ai-stack** realm, **Users**, the
   person, **ID** field). The user must have created that Keycloak user first (QUICKSTART section 7).
2. **Confirm before running.** Show the user the email, display name, and the Keycloak ID, and say
   that the command grants full BookStack admin rights. Wait for a yes.
3. **Run the command from the repo root.** BookStack is a service repo, so pass its compose file.
   Follow `doc/bookstack-admin-setup.md` section 2. Discard stdout, because the command may print a
   generated password that nobody needs:

   ```sh
   docker compose -f services/bookstack/docker-compose.yml exec bookstack php artisan bookstack:create-admin \
     --email="<email>" --name="<display name>" --external-auth-id="<keycloak-user-id>" \
     --generate-password --no-interaction >/dev/null
   ```

   Check the exit code. If the command reports that the account already exists, stop. Show the user
   section 3 of the guide and ask how to proceed. Do not improvise a fix.
4. **Report the result** as success or failure, with the exit code. Do not show the generated password
   or any other secret. Tell the user to sign in to BookStack with the Keycloak button.

## Step 9: Bare-metal operations

- **Start on boot.** Step 2 enables Docker. Every service has `restart: unless-stopped`, so the stack
  comes back after a reboot. Offer a reboot test, and run it only with the user's approval. After a
  reboot, the root stack must come up before the services.
- **Back up.** The data lives in Docker volumes. The root stack's volumes are `pgdata`, `openwebui_data`,
  and `openterminal_data`, prefixed with `private-ai-stack_`. The service volumes are `mariadb_data` and
  `bookstack_config` (BookStack), `hf_cache` (vLLM embedding), and `whisper_models` (Whisper, prefixed with
  `private-ai-stack_`). Run `docker volume ls` to get the exact names. Service volumes can carry a different
  project prefix. Also back up `.env`, `env/.env.*`, `services/*/env/.env.*`, and `certs/`. Losing
  `SECRETS_ENCRYPTION_KEY` makes the stored secrets unreadable.
- **Keep the bootstrap admin password** (`KC_BOOTSTRAP_ADMIN_PASSWORD`) in the user's password manager,
  not on the server or in chat.

## Done when

- `docker compose ps` for the root stack, and for each started service, shows every long-running service
  `running` or `healthy`, and the one-shot services exited with code 0.
- All five hostnames return the expected responses. A hostname for a service the user skipped is reported
  as skipped.
- The user has been told which values they still need to set, and which steps are theirs (Keycloak
  users, LINE webhook). The BookStack admin is done only if the user confirmed step 8b, and the exit
  code was reported.

End with a short report: what was installed, which services were started, which values the agent filled,
which values the user set, and what is left.
