# Quickstart

This guide deploys the stack on one Linux host. Read the [README](../README.md) first for an overview
of the services.

You can follow the steps by hand, or let an AI coding agent do most of the work. Start with the agent
route if you are new to the stack; it is faster and catches missing values.

## Deploy with an AI agent (recommended)

Most of the configuration is generated secrets and values derived from the hostnames. An agent fills
those in correctly, and asks you only for the values that need your decision: hostnames, your LLM
endpoint, and a few access choices.

Use an agent that can read and edit files and run shell commands:

- **Claude Code:** open the repository and run `/deploy-bare-metal`. The project skill in
  `.claude/skills/deploy-bare-metal/` covers a physical or VM Linux host from prerequisites to
  verification.
- **GitHub Copilot (VS Code agent mode):** open the repository and use the prompt below. The project instructions in `.github/` cover the repo and the prompt below fills in the required values while asking for each row marked **You**.

Prompt for any agent:

> Deploy this stack on this host by following `doc/QUICKSTART.md`. Fill in every row marked **Agent**.
> Ask me for every row marked **You**, a group at a time. You already have `.github/` in this repo; use it
> as-is and do not recreate or reconfigure GitHub/Copilot setup unless I ask. Do not open `.env` or
> `env/.env.*` files except the `*.example` templates. Do not print secret values in chat. Ask before
> installing system packages, opening firewall ports, or running any command with `sudo`.

Two rules for working with an agent:

- **Enter your own keys yourself.** Your LLM API key, NCBI email, and ngrok token are yours. Edit those
  lines in the file, rather than pasting them into the chat. Chat history may be stored outside the host.
- **Read the agent's summary before you start the stack.** Check the list of values it filled in, and
  confirm the five hostnames are the ones you intended.

The rest of this guide is the manual procedure. The agent follows the same steps.

## 1. Prerequisites

- **Docker Engine with the Compose v2 plugin.** Check with `docker compose version`.
- **An NVIDIA GPU with the NVIDIA Container Toolkit.** Ollama, Docling, and Whisper reserve GPUs.
  Check with:

  ```sh
  docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubuntu22.04 nvidia-smi
  ```

- **Ports 80 and 443 free on the host.** nginx is the only service that publishes ports.
- **An OpenAI-compatible LLM endpoint.** On a DGX Spark, deploy the model with **Model Launcher** in
  NVIDIA Sync. It runs vLLM and serves an OpenAI-compatible API. The feature is in beta and supports
  DGX Spark and DGX Station only. See the [Model Launcher guide](https://docs.nvidia.com/sync/latest/models.html).
  On other hardware, any OpenAI-compatible server works, such as vLLM on the host.

  Set these in Sync before you start the stack:
  - **Network access: LAN, not Localhost.** Localhost exposes the endpoint only through Sync's SSH tunnel to
    your computer, so the containers cannot reach it. LAN serves plain HTTP on every network the device is
    connected to.
  - **API key.** In LAN mode, anyone who can reach the endpoint can use it unless you set a key. Use
    **Generate API Key**, and enter that key as `LLM_API_KEY` and `OPENAI_API_KEY`.
  - **Endpoint and model ID.** Use **Copy endpoint** for the URL. It includes `/v1`. Get the model ID from
    `GET <endpoint>/models`, and use it as `LLM_MODEL`.
- **Hostnames for the five public services:** Keycloak, Open WebUI, agent-service, BookStack, and
  Docling. Use DNS records, `/etc/hosts` entries, or a wildcard service such as sslip.io.
- **Optional:** an ngrok account, if the LINE bot webhook must be reachable from the internet.

## 2. Get the code

```sh
git clone <repository-url> private-ai-stack
cd private-ai-stack
```

## 3. Create the environment files

Every configuration file is created from a tracked template. Copy all of them, then edit the copies:

```sh
cp .env.example .env
for f in env/.env.*.example; do
  cp "$f" "env/$(basename "$f" .example)"
done
```

Do not copy `env/.env.dev`. It is already tracked, and it holds only dev overrides.

In the tables below, each value is marked **You** (you decide it) or **Agent** (it is generated,
derived from other values, or fixed for this stack).

### 3.1 Fill in `.env` (shared)

The five hostnames come from one choice, and everything else in this file follows from them.

- **Using sslip.io (no DNS setup):** an agent can fill all five. Find the server's LAN IP, for example
  with `hostname -I`, and write each hostname as `<name>.<IP with dots replaced by dashes>.sslip.io`.
  For a server at `192.168.0.107`, that gives `auth.192-168-0-107.sslip.io`, `chat.192-168-0-107.sslip.io`,
  and so on. The IP must be the one your browser can reach. Confirm it with the user first.
- **Using your own DNS or `/etc/hosts`:** you choose the five names, for example `auth.example.test`.
  No `https://`.

| Variable | Filled by | Value |
| --- | --- | --- |
| `AUTH_HOST` | Agent (sslip.io) or **You** | `auth.<IP>.sslip.io`, or your own name for Keycloak. |
| `CHAT_HOST` | Agent (sslip.io) or **You** | `chat.<IP>.sslip.io`, or your own name for Open WebUI. |
| `APP_HOST` | Agent (sslip.io) or **You** | `app.<IP>.sslip.io`, or your own name for agent-service. |
| `BOOKSTACK_HOST` | Agent (sslip.io) or **You** | `bookstack.<IP>.sslip.io`, or your own name for BookStack. |
| `DOCLING_HOST` | Agent (sslip.io) or **You** | `docling.<IP>.sslip.io`, or your own name for Docling Serve. |
| `CHAT_PUBLIC_URL` | Agent | `https://` + `CHAT_HOST`. |
| `APP_PUBLIC_URL` | Agent | `https://` + `APP_HOST`. |
| `BOOKSTACK_PUBLIC_URL` | Agent | `https://` + `BOOKSTACK_HOST`. |
| `DOCLING_PUBLIC_URL` | Agent | `https://` + `DOCLING_HOST`. |
| `CERT_DAYS` | Agent | `365`, unless you need a different validity period. |
| `NGINX_ENVSUBST_FILTER` | Agent | `^(AUTH\|CHAT\|APP\|BOOKSTACK\|DOCLING)_HOST$`. Limits nginx substitution to the five hostname variables. Check it against `nginx/templates/default.conf.template`. |
| `SSL_CERT_FILE` | Agent | `/certs/ca-bundle.crt`, written by `nginx/gen-certs.sh`. |
| `REQUESTS_CA_BUNDLE` | Agent | `/certs/ca-bundle.crt`. |
| `NODE_EXTRA_CA_CERTS` | Agent | `/certs/ca-bundle.crt`. |

The `SSL_*` and CA rows are fixed paths. Change them only if you also change `gen-certs.sh`.

Use the same hostname everywhere. If `APP_HOST` is `app.example.test` here, use that name in every
`env/` file that refers to it.

### 3.2 Fill in the service files

#### Rules for generated values

- **Generate secrets** with `openssl rand -hex 32`. Hex output has no `/`, `+`, or `=`, so it is safe
  inside URLs. Use a separate value for each secret, and never reuse a value from an example or doc.
- **`SECRETS_ENCRYPTION_KEY`** must be 32 characters or more. If you change it later, the stored
  secrets become unreadable. Keep a copy with your other secrets.
- **`APP_KEY` (BookStack)** uses the Laravel format: `base64:` followed by `openssl rand -base64 32`.
- **Use internal service names** (`pgvector`, `keycloak`, `ollama`, `docling`, `mariadb`, `open-webui`)
  in container-to-container URLs. Use `https://` and the hostname from section 3.1 in browser-facing
  URLs.
- **"Same as"** means the value must be identical to the named variable in another file.

#### 3.2.1 `env/.env.pgvector`

| Variable | Filled by | Value |
| --- | --- | --- |
| `POSTGRES_USER` | Agent | `stack`. Keycloak connects as this user too (`KC_DB_USERNAME`). |
| `POSTGRES_PASSWORD` | Agent | Random hex. Same as `KC_DB_PASSWORD`. |
| `POSTGRES_DB` | Agent | `postgres` |
| `KEYCLOAK_DB`, `OPENWEBUI_DB`, `AGENT_DB`, `VECTOR_DB` | Agent | `keycloak`, `openwebui`, `agent`, `vector`. `postgres/init.sh` creates them on first start. |

#### 3.2.2 `env/.env.keycloak`

| Variable | Filled by | Value |
| --- | --- | --- |
| `KC_BOOTSTRAP_ADMIN_USERNAME` | **You** | Login name for the Keycloak admin console. |
| `KC_BOOTSTRAP_ADMIN_PASSWORD` | Agent | Random hex. Save it somewhere safe. You need it to sign in to the admin console. |
| `KC_DB_PASSWORD` | Agent | Same as `POSTGRES_PASSWORD`. |
| `KC_DB` | Agent | `postgres` |
| `KC_DB_URL` | Agent | `jdbc:postgresql://pgvector:5432/keycloak`, using the `KEYCLOAK_DB` value. |
| `KC_DB_USERNAME` | Agent | Same as `POSTGRES_USER`. |
| `KC_HOSTNAME` | Agent | Same as `AUTH_HOST`. |
| `KC_HTTP_ENABLED` | Agent | `true`. nginx terminates TLS, so Keycloak serves plain HTTP internally. |
| `KC_PROXY_HEADERS` | Agent | `xforwarded` |
| `KC_HEALTH_ENABLED` | Agent | `true` |
| `KC_REALM` | Agent | `ai-stack`. The realm name in every OIDC URL. |
| `OPENWEBUI_OIDC_CLIENT_ID` | Agent | `openwebui`. Same as `OAUTH_CLIENT_ID`. |
| `AGENT_OIDC_CLIENT_ID` | Agent | `agent-service`. Same as the agent-service file. |
| `BOOKSTACK_OIDC_CLIENT_ID` | Agent | `bookstack`. Same as the BookStack file. |
| `OPENWEBUI_OIDC_CLIENT_SECRET` | Agent | Random hex. Same as `OAUTH_CLIENT_SECRET`. |
| `AGENT_OIDC_CLIENT_SECRET` | Agent | Random hex. Same as the agent-service file. |
| `BOOKSTACK_OIDC_CLIENT_SECRET` | Agent | Random hex. Same as `OIDC_CLIENT_SECRET` in the BookStack file. |

`keycloak/realm.json` reads these values when Keycloak imports the realm. Set them before the first start.

#### 3.2.3 `env/.env.open-webui`

| Variable | Filled by | Value |
| --- | --- | --- |
| `WEBUI_SECRET_KEY` | Agent | Random hex. |
| `OAUTH_CLIENT_ID` | Agent | Same as `OPENWEBUI_OIDC_CLIENT_ID`. |
| `OAUTH_CLIENT_SECRET` | Agent | Same as `OPENWEBUI_OIDC_CLIENT_SECRET`. |
| `OAUTH_PROVIDER_NAME` | Agent | `Keycloak` |
| `OPENID_PROVIDER_URL` | Agent | `<OIDC_ISSUER>/.well-known/openid-configuration`. `OIDC_ISSUER` is in the agent-service file. |
| `OPENID_REDIRECT_URI` | Agent | `<CHAT_PUBLIC_URL>/oauth/oidc/callback`. Matches the redirect URI in `realm.json`. |
| `OAUTH_SCOPES` | Agent | `openid email profile roles` |
| `WEBUI_URL` | Agent | Same as `CHAT_PUBLIC_URL`. |
| `ENABLE_LOGIN_FORM` | Agent | `false`. Users sign in through Keycloak only. |
| `ENABLE_OAUTH_SIGNUP` | Agent | `true`. A Keycloak user gets an account on first sign-in. |
| `OAUTH_MERGE_ACCOUNTS_BY_EMAIL` | Agent | `false`. Set `true` only if existing local accounts should link to Keycloak by email. |
| `ENABLE_OAUTH_ROLE_MANAGEMENT` | Agent | `true` |
| `OAUTH_ROLES_CLAIM` | Agent | `roles` |
| `OAUTH_ALLOWED_ROLES` | **You** | Keycloak realm roles allowed to sign in. The realm defines `openwebui-user` and `openwebui-admin`. |
| `OAUTH_ADMIN_ROLES` | **You** | Keycloak realm roles that get Open WebUI admin rights, for example `openwebui-admin`. |
| `OPENAI_API_BASE_URL` | **You** | The endpoint from Sync's **Copy endpoint** (LAN mode), for example `http://<device-ip>:<port>/v1`. Same as `LLM_BASE_URL`. If the containers cannot reach that address, try `http://host.docker.internal:<port>/v1` with the same port. |
| `OPENAI_API_KEY` | **You** | The API key from Sync (**Generate API Key**). For a local server without auth, any non-empty string. Same as `LLM_API_KEY`. |
| `DATABASE_URL` | Agent | `postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@pgvector:5432/<OPENWEBUI_DB>` |
| `PGVECTOR_DB_URL` | Agent | Same form as `DATABASE_URL`, with `<VECTOR_DB>` as the database. |
| `PORT` | Agent | `3000`. nginx routes to this port. |
| `RAG_EMBEDDING_ENGINE` | Agent | `ollama` |
| `RAG_EMBEDDING_MODEL` | Agent | Same as `OLLAMA_EMBED_MODEL`. |
| `RAG_OLLAMA_BASE_URL` | Agent | `http://ollama:11434` |
| `ENABLE_FORWARD_USER_INFO_HEADERS` | Agent | `false` |

#### 3.2.4 `env/.env.agent-service`

| Variable | Filled by | Value |
| --- | --- | --- |
| `AUTH_SECRET` | Agent | Random hex. |
| `SESSION_SECRET` | Agent | Random hex. |
| `SECRETS_ENCRYPTION_KEY` | Agent | Random hex, 64 characters. |
| `AGENT_OIDC_CLIENT_ID` | Agent | Same as the Keycloak file. |
| `AGENT_OIDC_CLIENT_SECRET` | Agent | Same as the Keycloak file. |
| `OIDC_ISSUER` | Agent | `https://<AUTH_HOST>/realms/<KC_REALM>` |
| `MCP_JWT_ISSUER` | Agent | Same as `OIDC_ISSUER`. |
| `MCP_JWKS_URL` | Agent | `<OIDC_ISSUER>/protocol/openid-connect/certs` |
| `MCP_JWT_AUDIENCE` | Agent | Leave empty. The audience check is optional. |
| `AGENT_DATABASE_URL` | Agent | `postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@pgvector:5432/<AGENT_DB>` |
| `LLM_BASE_URL` | **You** | Same as `OPENAI_API_BASE_URL`. |
| `LLM_API_KEY` | **You** | Same as `OPENAI_API_KEY`. |
| `LLM_MODEL` | **You** | The model `id` from `GET <endpoint>/models`. With Model Launcher, copy it from the response. |
| `NODE_ENV` | Agent | `production` |
| `PORT` | Agent | `3000` |
| `HOSTNAME` | Agent | `0.0.0.0` |
| `NEXT_TELEMETRY_DISABLED` | Agent | `1` |
| `OPEN_WEBUI_URL` | Agent | `http://open-webui:3000`. Internal URL used by the LINE bot. |
| `DOCLING_API_URL` | Agent | `http://docling:5001` |
| `DOCLING_TIMEOUT_SECONDS` | Agent | The default from the code. |
| `NCBI_TOOL_NAME` | Agent | `agent-service` |
| `NCBI_API_BASE_URL`, `NCBI_TIMEOUT_SECONDS`, `NCBI_MAX_RETRIES` | Agent | The defaults in `agent-service/lib/ncbi/client.ts`. |
| `OPENFDA_API_BASE_URL`, `OPENFDA_TIMEOUT_SECONDS`, `OPENFDA_MAX_RETRIES`, `OPENFDA_RETRY_BACKOFF_SECONDS`, `OPENFDA_RATE_LIMIT_PER_SECOND` | Agent | The defaults in the code. |
| `GPSS_API_BASE_URL`, `GPSS_API_TIMEOUT_SECONDS` | Agent | Leave empty to use the built-in defaults. |

For numeric settings, copy the code default into the file instead of leaving it blank. The file then
shows what actually runs.

#### 3.2.5 `env/.env.bookstack`

| Variable | Filled by | Value |
| --- | --- | --- |
| `OIDC_CLIENT_ID` | Agent | Same as `BOOKSTACK_OIDC_CLIENT_ID`. |
| `OIDC_CLIENT_SECRET` | Agent | Same as `BOOKSTACK_OIDC_CLIENT_SECRET`. |
| `OIDC_ISSUER` | Agent | Same as `OIDC_ISSUER` in the agent-service file. |
| `OIDC_ISSUER_DISCOVER` | Agent | `true` |
| `AUTH_METHOD` | Agent | `oidc`. BookStack signs in through Keycloak only. |
| `OIDC_NAME` | Agent | `Keycloak` |
| `OIDC_DISPLAY_NAME_CLAIMS` | Agent | `name` |
| `APP_URL` | Agent | Same as `BOOKSTACK_PUBLIC_URL`. |
| `APP_KEY` | Agent | `base64:` followed by `openssl rand -base64 32`. |
| `PUID`, `PGID` | Agent | The host user's IDs, from `id -u` and `id -g`. |
| `TZ` | Agent | `Asia/Taipei` |
| `DB_HOST` | Agent | `mariadb` |
| `DB_PORT` | Agent | `3306` |
| `DB_DATABASE` | Agent | Same as `MARIADB_DATABASE`. |
| `DB_USERNAME` | Agent | Same as `MARIADB_USER`. |
| `DB_PASSWORD` | Agent | Same as `MARIADB_PASSWORD`. |
| `DATABASE_URL` | Agent | Leave empty. The template sets it empty on purpose. |

#### 3.2.6 `env/.env.mariadb`

| Variable | Filled by | Value |
| --- | --- | --- |
| `MARIADB_ROOT_PASSWORD` | Agent | Random hex. |
| `MARIADB_DATABASE` | Agent | `bookstack` |
| `MARIADB_USER` | Agent | `bookstack` |
| `MARIADB_PASSWORD` | Agent | Random hex. |

#### 3.2.7 `env/.env.ollama`

| Variable | Filled by | Value |
| --- | --- | --- |
| `OLLAMA_EMBED_MODEL` | **You** | The embedding model to download, for example `nomic-embed-text`. Open WebUI uses it for RAG. |
| `OLLAMA_SERVER_URL` | Agent | `http://ollama:11434` |

#### 3.2.8 `env/.env.whisper`

| Variable | Filled by | Value |
| --- | --- | --- |
| `WHISPER__INFERENCE_DEVICE` | Agent | `cuda` if the GPU check in section 1 passed, otherwise `cpu`. |

#### 3.2.9 `env/.env.docling` and `env/.env.ngrok`

| Variable | Filled by | Value |
| --- | --- | --- |
| `DOCLING_SERVE_ENABLE_UI` | Agent | `false`. Set `true` only if you want the Docling web UI at `DOCLING_HOST`. |
| `NGROK_AUTHTOKEN` | **You** | From your ngrok dashboard. Needed only for the LINE webhook (section 9). |

Never commit the filled-in files. `.gitignore` already excludes them.

## 4. Point the hostnames at the host

Each public hostname must resolve to the machine that runs Docker. Choose one approach:

- **DNS:** create an A record for each of the five names.
- **Local testing:** add this line to `/etc/hosts` on your workstation:

  ```
  <server-ip>  auth.example.test chat.example.test app.example.test bookstack.example.test docling.example.test
  ```

- **sslip.io:** use names such as `auth.192-168-0-107.sslip.io`. They resolve to the IP with no DNS setup.

## 5. Start the stack

```sh
./start.sh          # same as ./start.sh prod
```

The first run takes a while. It builds `agent-service`, pulls the images, downloads the Ollama
embedding model, and imports the Keycloak realm. Whisper downloads its speech model the first time it
is used. `start.sh` ends by printing `docker compose ps`.

Startup order:

1. `certs` generates a self-signed certificate in `certs/` that covers the five hostnames, plus a
   `ca-bundle.crt` for the containers. It runs once and exits. If `certs/tls.crt` already exists, it is
   reused.
2. `pgvector`, `mariadb`, and `ollama` start. `ollama-pull` downloads the embedding model.
3. `keycloak` imports `keycloak/realm.json` on its first start, when its database is empty.
4. `open-webui`, `agent-service`, `bookstack`, `docling`, and `whisper` start, then `nginx`.

Check the state:

```sh
docker compose ps
docker compose logs -f keycloak agent-service
```

Every service should reach `running` or `healthy`. `certs` and `ollama-pull` exit when they finish, and
that is expected. So does `ngrok` if it has no authtoken.

## 6. Trust the certificate

The certificate is self-signed, so browsers warn until you trust it. For a test setup, accept the
warning. Otherwise, import `certs/tls.crt` into your OS or browser trust store.

## 7. Create the first users

1. **Keycloak admin console:** open `https://<AUTH_HOST>/admin/`. Sign in with the bootstrap admin
   from `env/.env.keycloak`, and switch to the **ai-stack** realm.
2. Create a user for yourself, set a password, and enable **Email verified**.
3. **BookStack:** if you need a BookStack admin, follow
   [bookstack-admin-setup.md](bookstack-admin-setup.md).
4. **Open WebUI:** sign in with the Keycloak button. Keycloak roles control access.
5. **PubMed (optional):** ask the assistant to call `set_ncbi_contact_email` through the NCBI MCP. A secure
   form opens, and you enter your contact email there. NCBI asks API clients for this address, but
   PubMed search works without it. The value is stored for your account, not in any env file.

Create named users for daily work. Keep the bootstrap admin for emergencies, and do not paste its
password into any document or ticket.

### 7.1 Configure Open WebUI in the browser

Most Open WebUI settings come from the env files, so the stack works after section 5 without any
changes here. Use this checklist to confirm the settings and add the parts that need the web UI. Menu
names differ slightly between Open WebUI versions. Look for the same settings under the names you see.

Sign in to `https://<CHAT_HOST>` with a Keycloak user that has the `openwebui-admin` role (the role
named in `OAUTH_ADMIN_ROLES`). Open the **Admin Panel** from the account menu.

1. **LLM connection.** Go to **Settings → Connections**. The OpenAI-compatible connection should
   point at `OPENAI_API_BASE_URL`. If the connection has a verify button, use it. A failed check here
   usually means the model is not running in Sync (**Start Model**), Sync's network access is still
   Localhost, or the URL is wrong from inside the container.
2. **Models.** Go to **Models**. Your `LLM_MODEL` should be listed. Set the model you want as the
   default, and hide any model that users should not see.
3. **Documents (RAG).** Go to **Settings → Documents**. The embedding engine should be **Ollama** and
   the embedding model should be `OLLAMA_EMBED_MODEL`. Upload a small PDF in a chat to confirm that it
   is indexed.
4. **Audio (speech-to-text).** Go to **Settings → Audio**. The stack runs Whisper (Speaches) as an
   OpenAI-compatible service at `http://whisper:8000`, and no env file sets Open WebUI's audio options.
   Set these values:
   - **Speech-to-text engine:** OpenAI-compatible.
   - **API base URL:** `http://whisper:8000/v1`.
   - **API key:** any placeholder text if the form requires one. The Whisper service checks no key.
   - **Speech-to-text model:** `Systran/faster-whisper-small`, the default of `WHISPER_MODEL` in agent-service.
     This field is required. If it is empty, the transcription request fails with HTTP 422 and the message
     `Field required` on `model`. Do not use `whisper-1`. It returns HTTP 404 on this stack.

   Whisper downloads a model the first time it is used, so the first transcription is slow. Record a short
   voice message in a chat to test. If it fails, check `docker compose logs whisper`. Text-to-speech is not
   part of this stack, so leave that setting at its default.

   LINE voice messages use agent-service, not this setting. Its Whisper URL and model come from
   `WHISPER_URL` and `WHISPER_MODEL`, which default to the same values.
5. **Users and roles.** Go to **Users**. Users with `openwebui-user` are regular users, and users with
   `openwebui-admin` are admins. If new sign-ins wait for approval, change the default role under
   **Settings → General**, or approve those users here.
6. **MCP tools.** Import the agent-service tool servers from the JSON files in `openwebui/mcp/`, one file
   per service.
   - **First, change the URL in every file.** Replace the sample host `app.192-168-0-107.sslip.io` with
     the host of your `APP_PUBLIC_URL`. Otherwise Open WebUI connects to the sample host. Do not commit
     the change. `openwebui/mcp/README.md` has the command.
   - Then, for each imported connection, set the client ID and secret from section 2 of
     [mcp-open-webui-setup.md](mcp-open-webui-setup.md) and save. Section 3 of that guide has the import
     steps.
   - Check the connection status after saving.

Open WebUI saves many settings in its database the first time it starts. After that, changing a value
in an env file does not change it. If a setting you changed in `env/.env.open-webui` seems to have no
effect, change it in the Admin Panel as well.

## 8. Verify

Open each URL in a browser and confirm the page loads after sign-in:

| URL | Expected |
| --- | --- |
| `https://<AUTH_HOST>/realms/ai-stack/.well-known/openid-configuration` | JSON document |
| `https://<CHAT_HOST>` | Open WebUI sign-in page |
| `https://<APP_HOST>` | agent-service portal |
| `https://<BOOKSTACK_HOST>` | BookStack, with a Keycloak sign-in button |
| `https://<DOCLING_HOST>` | Docling Serve |

Then, in Open WebUI, send a test chat message to confirm the LLM endpoint works. Upload a small PDF to
confirm that embeddings and Docling work.

## 9. Optional: LINE bot

LINE must reach agent-service from the internet. With `env/.env.ngrok` in place, `ngrok` forwards its
tunnel to `agent-service:3000`.

1. **Create a LINE Messaging API channel.** Follow the LINE guide at
   [developers.line.biz/en/docs/messaging-api](https://developers.line.biz/en/docs/messaging-api/). You need
   a LINE Developers account and a provider. Note the channel secret and the channel access token.
2. **Find the public URL.** Look for the public `https://` forwarding URL in `docker compose logs ngrok`.
   It looks like `https://<random-name>.ngrok-free.app` and is the `<that-url>` in the next step. Without a
   reserved domain on your ngrok account, the URL can change when the tunnel restarts. If it does, update
   the webhook in the LINE console.
3. **Set the webhook.** In the channel's Messaging API settings, set the webhook URL to
   `<that-url>/api/line/webhook`, turn on **Use webhook**, and use **Verify** to test it.
4. **Store the credentials.** Ask the assistant in Open WebUI to call `line_set_credentials`. A secure form opens. Enter the channel secret and access token there, not in an env file. The first user to do this becomes the bot owner.

The bot's tool list and chat features are read from `openwebui/line-bot-tools.json` and
`openwebui/line-bot-features.json` on every request, so you do not need to restart after editing them.

## 10. Development mode

For hot reload on `agent-service`:

```sh
./start.sh dev
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f agent-service
```

Dev mode also loads `env/.env.dev`. Install npm packages inside the container, not on the host. See
the [README](../README.md#development) for the commands.

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| `.env not found` from `start.sh` | Step 3 was skipped. Copy `.env.example` to `.env`. |
| `ollama-pull` fails or keeps waiting | The Ollama server is not healthy yet, or `OLLAMA_EMBED_MODEL` is wrong. Check `docker compose logs ollama ollama-pull`. |
| GPU services fail to start | The NVIDIA Container Toolkit is missing or not set up for Docker. Re-run the test in section 1. |
| Port 80 or 443 already in use | Another web server is running. Stop it. Do not move the nginx ports without a reason, because only nginx publishes ports. |
| Keycloak ignores `realm.json` changes | Realm import runs only on an empty database. Make the change in the admin console, or reset the Keycloak database. |
| Sign-in loops or "invalid redirect" | A hostname or client secret does not match between `.env`, the `env/` files, and the Keycloak client settings. |
| Certificate does not cover a hostname | The certificate was made before you changed the hostnames. Delete `certs/tls.crt` and `certs/tls.key`, then run `./start.sh` again. |
| A change in `.env` or `env/` has no effect | Run `./start.sh` again so Compose recreates the affected containers. |

For more detail, read the service logs with `docker compose logs -f <service>`.
