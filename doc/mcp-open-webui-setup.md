# Connecting Open WebUI to the agent-service MCP endpoints

This document explains how to let Open WebUI obtain an OAuth token from Keycloak and call the agent-service MCP endpoints.
It uses a **pre-registered** Keycloak client. Anonymous dynamic client registration is not enabled.

> Replace every placeholder hostname below with the values from `.env`: `APP_PUBLIC_URL`, `CHAT_PUBLIC_URL`,
> and `OIDC_ISSUER`. Never copy real secret values into this document or the import files.

## 1. Prerequisites

The following variables must exist in `.env`. Only the names are listed here; set the values yourself.

| Variable | Purpose |
| --- | --- |
| `APP_PUBLIC_URL` | Public URL of agent-service, used in `resource_metadata` |
| `OIDC_ISSUER` | Keycloak realm issuer, e.g. `https://auth.<host>/realms/ai-stack` |
| `MCP_JWT_ISSUER` | Same value as `OIDC_ISSUER`, used by MCP to verify tokens |
| `MCP_JWKS_URL` | Realm JWKS URL, i.e. `<issuer>/protocol/openid-connect/certs` |
| `CHAT_PUBLIC_URL` | Public URL of Open WebUI |

The MCP JSON files should use the base URL from `APP_PUBLIC_URL`, Open WebUI uses `CHAT_PUBLIC_URL`, and
Keycloak uses `OIDC_ISSUER`. After changing `.env`, recreate the affected containers, or the changes will
not take effect:

```
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d agent-service
```

## 2. Create the Keycloak client

1. Open the admin console at `https://auth.<host>/admin/` and switch to the realm (for example `ai-stack`).
2. Go to **Clients → Create client** and set:
   - **Client ID**: `mcp-openwebui` (any name you like)
   - **Client authentication**: On (confidential client)
   - **Standard flow**: On
3. Set **Valid redirect URIs** to:
   `https://chat.<host>/oauth/clients/*`
   Open WebUI's callback URL includes the connection ID, so a wildcard is used. It is limited to the Open WebUI host.
4. Set **Web origins** to `https://chat.<host>`.
5. Under **Advanced → PKCE Code Challenge Method**, choose `S256`.
6. Save, then open the **Credentials** tab and copy the **Client secret**. It is only for Open WebUI. Do not commit it to version control or paste it into chat logs.

## 3. Import the MCP configuration

The MCP connections can be imported into Open WebUI from the JSON files in `openwebui/mcp/`. Each service has one file, `tool-server-<name>.json`.

Each file is a JSON array with one connection. Its `url` has the form
`<APP_PUBLIC_URL>/api/mcp/<name>`. The tracked files contain a sample host; copy the files to a temporary
directory or make a local-only edit and replace that host with the host component of your own
`APP_PUBLIC_URL` before import. Do not commit deployment-specific URLs. See
`openwebui/mcp/README.md`.

1. Sign in to `https://chat.<host>/` as an administrator.
2. Open the external tools (MCP) settings. The menu path depends on the Open WebUI version. Choose **Import** and select a file from `openwebui/mcp/`.
3. Import each file you need. Check the connection list after each import, because some versions replace the existing list instead of adding to it.
4. Open each imported connection and complete the OAuth fields. The file leaves `key` empty, so the secret is not imported:
   - **Auth type**: OAuth
   - **Client ID**: `mcp-openwebui`
   - **Client secret**: the value copied in section 2
5. Save, then sign in to Keycloak when prompted, as described in section 4.

Do not add the client secret to the JSON files. The files are only for the URL and the service metadata.

## 4. Add the MCP connection in Open WebUI manually

Use this if you cannot import the files.

1. Sign in to `https://chat.<host>/` as an administrator.
2. Open the MCP server settings (the path depends on the version; it is usually under the admin tools or external tools settings) and add a connection:
   - **URL**: `https://app.<host>/api/mcp/ncbi`
   - **Auth type**: OAuth
   - **OAuth server URL (issuer)**: `https://auth.<host>/realms/ai-stack`
   - **Client ID**: `mcp-openwebui`
   - **Client secret**: the value copied in step 2
3. Save. Open WebUI redirects you to Keycloak to sign in. After you approve, you return to Open WebUI. Tokens refresh automatically from then on.

The discovery document is at `https://auth.<host>/realms/ai-stack/.well-known/openid-configuration`. Use it to confirm the endpoints.

## 5. Available endpoints

| Endpoint | Tools |
| --- | --- |
| `/api/mcp/ncbi` | `search_papers`, `get_paper_abstract`, `set_ncbi_api_key`, `get_ncbi_api_key_status` |
| `/api/mcp/openfda` | `search_adverse_events`, `search_recall`, `search_510k`, and 5 other `search_*` tools, plus API-key tools |
| `/api/mcp/gpss-api` | `search_patents`, `set_gpss_credentials`, `get_gpss_credential_status`, `delete_gpss_credentials` |
| `/api/mcp/docling` | `convert_document_url`, `start_document_conversion`, `get_conversion_status`, `get_conversion_result` |
| `/api/mcp/line` | `line_set_credentials` (secure form, owner only), `line_set_user_profile` (owner only; fills the reply template variables), `line_check_config`, `line_check_api`, `line_check_tunnel` (status checks; no secret values) |
| `/api/mcp/bookstack` | BookStack read and write tools that use each caller's stored API token |

Each endpoint also serves `/api/mcp/<name>/protected-resource`, which describes the Keycloak authorization server.

## 6. Verification

Check the MCP endpoint's response without a token:

```
curl -sk -D - -o /dev/null -X POST -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"ping"}' https://app.<host>/api/mcp/ncbi
```

Expected result: `401`, with a header of the form `WWW-Authenticate: Bearer resource_metadata="..."`.

In Open WebUI, confirm the connection shows as connected and lists the tools.

## 7. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| MCP returns `500 MCP authentication is not configured` | `MCP_JWT_ISSUER` or `MCP_JWKS_URL` is not set | Set the variables and recreate the `agent-service` container |
| 401 `invalid_token` | Token expired, issuer mismatch, or JWKS not reachable | Make sure `OIDC_ISSUER` matches the issuer the browser sees exactly |
| Keycloak shows `Invalid redirect URI` | Callback URL is not in the client settings | Check that Valid redirect URIs contains `https://chat.<host>/oauth/clients/*` |
| TLS errors in Open WebUI | The self-signed certificate is not trusted | Check that `REQUESTS_CA_BUNDLE` / `SSL_CERT_FILE` in the `open-webui` container point to `/certs/tls.crt` |
| Still 401 after signing in | The OAuth server URL in Open WebUI differs from the issuer | Confirm the issuer URL and that the `.well-known` document is reachable |

To view logs:

```
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f agent-service open-webui
```

## 8. Security notes

- **Roles are not checked.** MCP only verifies that the token is valid. Any user who can sign in to the realm can call MCP.
- **Wildcard callback.** The redirect URI is limited to the Open WebUI host. If other services run on that host, reassess this.
- **Client secret.** Store it only in the Open WebUI connection settings. Do not write it to `.env` or this document.
- **Single replica.** Elicitation (form or URL prompts) requires a single `agent-service` replica. Confirm this before scaling horizontally.
