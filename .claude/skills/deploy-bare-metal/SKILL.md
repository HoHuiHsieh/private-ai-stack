---
name: deploy-bare-metal
description: Deploy private-ai-stack (Docker Compose) on a bare-metal or fresh Linux server, from host prerequisites through verification. Use when asked to install, set up, deploy, or bring up this stack on a physical server, a new host, or a clean machine.
---

# Deploy private-ai-stack on bare metal

Goal: take a fresh Linux server to a running stack, with every service healthy and reachable at the
five public hostnames.

`doc/QUICKSTART.md` is the source of truth for the env file values (sections 3 to 8). Use its tables
and do not copy them here. This skill adds the host setup, the safety rules, and the order of work.

## Ground rules

- **Confirm the target first.** Get a yes on the host (hostname or IP), the distro, and the list of
  system changes: packages, Docker, the NVIDIA toolkit, firewall rules, and the `docker` group. Do not
  run a `sudo` command before that yes.
- **Do not read secrets.** Never open `.env` or `env/.env.*` except the `*.example` templates and
  `env/.env.dev`. Never print a secret value. Write generated values straight into the files (step 6),
  and show only variable names.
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

Ollama, Docling, and Whisper reserve NVIDIA GPUs. Do this step only when `nvidia-smi` works.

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

If there is no GPU, stop. The GPU services in `docker-compose.yml` will fail to start. Do not edit the
compose file to remove them without the user's approval. Ask the user how to proceed.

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

Do not change the git identity.

## Step 6: Create and fill the env files

Follow `doc/QUICKSTART.md` section 3:

1. **Copy the templates** with the command in QUICKSTART section 3. Do not copy `env/.env.dev`.
2. **Settle the hostnames first.** Ask whether to use sslip.io or the user's own DNS. For sslip.io, read
   the server's LAN IP (`hostname -I`) and propose `<name>.<IP with dashes>.sslip.io` for the five names.
   Get the user to confirm the IP their browser uses. For your own DNS, ask for the five names.
   Then collect the "You" values in one batch. Ask for: `KC_BOOTSTRAP_ADMIN_USERNAME`,
   `OAUTH_ALLOWED_ROLES`, `OAUTH_ADMIN_ROLES`, the LLM endpoint (`OPENAI_API_BASE_URL` / `LLM_BASE_URL`),
   `LLM_MODEL`, `OLLAMA_EMBED_MODEL`, and whether to set `NGROK_AUTHTOKEN`. The NCBI contact email is not
   an env value. The user enters it later through the NCBI MCP form (`set_ncbi_contact_email`). Ask the user
   to enter their own API keys (`OPENAI_API_KEY`, `LLM_API_KEY`, `NGROK_AUTHTOKEN`) in the file, not in chat.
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
4. **Check which values are still empty, by name only:**

   ```sh
   grep -HE '^[A-Z_0-9]+=$' .env $(ls env/.env.* | grep -v example | grep -v '\.dev$')
   ```

   Every line this prints must be a "You" value that the user has not supplied yet. Do not print the
   other lines. The `certs` and `ngrok` entries are optional.

Also in this step, check the `Asia/Taipei` timezone, and check that `OPEN_WEBUI_URL` points to
`http://open-webui:3000`.

## Step 7: Start the stack

```sh
./start.sh
docker compose ps
```

The first run takes a long time. It builds `agent-service`, pulls images, and downloads the Ollama
embedding model. Watch the services that are not healthy:

```sh
docker compose logs --tail=100 <service>
```

Fix the cause, then run `./start.sh` again. Compose recreates only the containers whose config changed.
Use the troubleshooting table in QUICKSTART.

`certs` and `ollama-pull` are one-shot services and should exit with code 0. `ngrok` exits without an
authtoken, and that is fine.

## Step 8: Verify

Use the user's hostnames. The certificate is self-signed, so pass `-k`:

```sh
curl -sk -o /dev/null -w '%{http_code}\n' "https://$AUTH_HOST/realms/ai-stack/.well-known/openid-configuration"
```

Check the other four hostnames the same way. Expect `200`, or a redirect to the sign-in page. Report the
actual codes. Do not assume them. Also confirm that every service is `running` or `healthy` in
`docker compose ps`.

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
3. **Run the command from the repo root.** Follow `doc/bookstack-admin-setup.md` section 2. Discard
   stdout, because the command may print a generated password that nobody needs:

   ```sh
   docker compose exec bookstack php artisan bookstack:create-admin \
     --email="<email>" --name="<display name>" --external-auth-id="<keycloak-user-id>" \
     --generate-password --no-interaction >/dev/null
   ```

   Check the exit code. If the command reports that the account already exists, stop. Show the user
   section 3 of the guide and ask how to proceed. Do not improvise a fix.
4. **Report the result** as success or failure, with the exit code. Do not show the generated password
   or any other secret. Tell the user to sign in to BookStack with the Keycloak button.

## Step 9: Bare-metal operations

- **Start on boot.** Step 2 enables Docker. Every service has `restart: unless-stopped`, so the stack
  comes back after a reboot. Offer a reboot test, and run it only with the user's approval.
- **Back up.** The data lives in Docker volumes prefixed with `private-ai-stack_`: `pgdata`,
  `mariadb_data`, `openwebui_data`, `bookstack_config`, `ollama_data`, and `whisper_models`. Also back up
  `.env`, `env/.env.*`, and `certs/`. Losing `SECRETS_ENCRYPTION_KEY` makes the stored secrets unreadable.
- **Keep the bootstrap admin password** (`KC_BOOTSTRAP_ADMIN_PASSWORD`) in the user's password manager,
  not on the server or in chat.

## Done when

- `docker compose ps` shows every long-running service `running` or `healthy`, and the one-shot services
  exited with code 0.
- All five hostnames return the expected responses.
- The user has been told which values they still need to set, and which steps are theirs (Keycloak
  users, LINE webhook). The BookStack admin is done only if the user confirmed step 8b, and the exit
  code was reported.

End with a short report: what was installed, which values the agent filled, which values the user set,
and what is left.
