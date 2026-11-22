# Quickstart

Deploys the stack on one Linux host. Read the [README](README.md) first. An AI agent does most of the
work; this guide lists the steps only you can do.

## Before you start (you)

1. **Host:** Docker Engine with the Compose v2 plugin, the NVIDIA Container Toolkit, and ports 80 and 443 free.
2. **LLM endpoint:** in NVIDIA Sync ([Model Launcher guide](https://docs.nvidia.com/sync/latest/models.html)),
   set **Network access: LAN** (not Localhost), click **Generate API Key**, and **Copy endpoint**. Start the model.
   Any OpenAI-compatible server works instead.
3. **Hostnames:** pick a scheme. Either sslip.io (`auth.<IP-with-dashes>.sslip.io`, and so on, for the IP your browser
   reaches) or your own DNS / `/etc/hosts` names.
4. **Optional:** an ngrok account, for the LINE webhook.

Enter the LLM key and the ngrok token in the env files yourself. Do not paste them into chat.

## Deploy (agent)

Use Claude Code (`/deploy-bare-metal`) or GitHub Copilot agent mode with this prompt:

> Deploy this stack on this host by following `QUICKSTART.md`. Ask me only for the rows marked **You** in
> section "Before you start", one group at a time. Do not open `.env` or `env/.env.*` except the `*.example`
> templates. Do not print secret values in chat. Ask before installing packages, opening firewall ports, or
> running `sudo`.

The agent should:

1. Create `.env` and `env/.env.*` from the `*.example` templates (never copy `env/.env.dev`). Create each
   sub-project's env files from `services/<name>/env/*.example`.
2. Generate every secret with `openssl rand -hex 32`, one value per secret. `SECRETS_ENCRYPTION_KEY` must be 32+
   characters (agent-service: 64 hex). Share a value across files only where the templates say "same as".
3. Fill in hostnames, `*_PUBLIC_URL` values (BookStack at `https://<APP_HOST>/bookstack`, Docling at
   `https://<APP_HOST>/docling`), and OIDC settings. Keep `BOOKSTACK_HOST` and `DOCLING_HOST` set, because the
   certificate uses them.
4. Set `LLM_BASE_URL` and `OPENAI_API_BASE_URL` from the Sync endpoint, and `LLM_MODEL` from `GET <endpoint>/models`.
   Leave `LLM_API_KEY`, `OPENAI_API_KEY`, and `NGROK_AUTHTOKEN` for the user.
5. Set `RAG_EMBEDDING_ENGINE=openai`, `RAG_OPENAI_API_BASE_URL=http://vllm-embedding:8000/v1`,
   `RAG_EMBEDDING_MODEL=Qwen/Qwen3-Embedding-0.6B`. Set `WHISPER__INFERENCE_DEVICE` to `cuda` if the GPU test
   passes, otherwise `cpu`.
6. Start the root stack with `./start.sh`, then each sub-project you need (`vllm-embedding`, `whisper`, `docling`,
   `bookstack`; `line` only if the user wants LINE): `./start.sh prod <service>`.
7. Check with `docker compose ps` and `curl` each URL in the verify table below. Report the results.

Tell the user the list of values filled in and the ones still needed, before you start the stack.

## After deploy (you)

1. **Trust the certificate.** It is self-signed. Accept the warning for a test setup, or import `certs/tls.crt`.
2. **Keycloak:** open `https://<AUTH_HOST>/admin/`, sign in with the bootstrap admin (the password the agent
   generated is in `env/.env.keycloak`; read it there yourself), switch to the **ai-stack** realm, create your user
   with **Email verified**. Keep the bootstrap admin for emergencies.
3. **Open WebUI admin panel** (sign in as an `openwebui-admin` user at `https://<CHAT_HOST>`):
   - **Audio:** speech-to-text **OpenAI-compatible**, base URL `http://whisper:8000/v1`, model
     `Systran/faster-whisper-small` (required; `whisper-1` returns 404). Record a test voice message.
   - **MCP tools:** import the JSON files in `openwebui/mcp/` after replacing the sample host
     `app.192-168-0-107.sslip.io` with your `APP_HOST` (do not commit it). Set client ID and secret per
     [mcp-open-webui-setup.md](doc/mcp-open-webui-setup.md).
   - Confirm **Connections** verifies and that the RAG embedding model works by uploading a small PDF.
4. **BookStack admins:** see [bookstack-admin-setup.md](doc/bookstack-admin-setup.md).
5. **LINE (optional):** see section below.

### Verify

| URL | Expected |
| --- | --- |
| `https://<AUTH_HOST>/realms/ai-stack/.well-known/openid-configuration` | JSON |
| `https://<CHAT_HOST>` | Open WebUI sign-in |
| `https://<APP_HOST>` | agent-service portal |
| `https://<APP_HOST>/bookstack/` | BookStack with a Keycloak button |
| `https://<APP_HOST>/docling/` | Docling Serve |

## Optional: LINE bot (you)

1. Create a LINE Messaging API channel ([guide](https://developers.line.biz/en/docs/messaging-api/)). Note the
   channel secret and access token.
2. Get the public URL from `docker compose -f services/line/docker-compose.yml logs ngrok`. Set the LINE webhook
   to `<that-url>/api/line/webhook`, enable **Use webhook**, and click **Verify**.
3. In Open WebUI, ask the assistant to call `line_set_credentials` and enter the secret and token in the secure
   form. The first user to do this becomes the bot owner.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Sub-project fails with `private-ai-stack_backend` not found | Start the root stack first. |
| GPU services fail | Configure the NVIDIA Container Toolkit for Docker. |
| Sign-in loop or "invalid redirect" | Hostname or client secret mismatch across `.env`, `env/`, and Keycloak. |
| Certificate missing a hostname | Delete `certs/tls.crt` and `certs/tls.key`, then run `./start.sh`. |

Logs: `docker compose logs -f <service>`, or `docker compose -f services/<name>/docker-compose.yml logs -f <service>`.
