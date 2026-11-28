---
name: docgen
description: Generate a structured document schema and its contents with the docgen MCP service. Use when asked to design a document schema (e.g. contactInfoSchema), generate a structured document from a schema, manage the per-user schema cache, or set the Open WebUI key for docgen.
---

# docgen: schema creation and document generation

docgen is an MCP service (`POST /api/mcp/docgen`, Keycloak bearer token) that designs document
schemas and generates the document content that matches them. A LangChain agent uses the local LLM
from `models.json` (default tier `fast`) and may call the stack's docling and bookstack MCP tools to
retrieve additional content.

## Concepts

- **Schema**: a JSON Schema object describing a document. Its `properties` are the document's
  sections or fields. Nested objects express the section hierarchy (each section is a property whose
  value is itself a JSON Schema object). The top-level `description` carries the tone, register and
  mood the document should use. When the document should contain images, the schema has a top-level
  `images` array of `{ key, description }` placeholders.
- **Document**: the content that matches a schema. Every required field is present; each section is
  filled with well-written content in the requested tone/register/mood. Image placeholders are
  written as `![<key>](image:<key>)` and replaced with embedded base64 data URLs before upload.
- **Cache**: schemas are cached per user in a local SQLite database, keyed by `name`. A cached
  schema is reused when `use_cache` is true, so repeated requests are fast and consistent.
- **File output**: the finished document is rendered to Markdown, uploaded to Open WebUI, and the
  tool returns the uploaded `file_id` (not the content).

## Workflow

### 1. Create (or reuse) a schema

Call `docgen_generate_schema`:

```json
{
  "name": "contactInfoSchema",
  "request": "A contact card for a person: name, email, phone, and a short bio section.",
  "tone": "professional",
  "register": "formal",
  "mood": "warm",
  "use_cache": true
}
```

- `name` is the cache key (e.g. `contactInfoSchema`).
- `use_cache` (default `true`) returns the cached schema for `name` if it exists, without calling
  the model. Set it to `false` to force a fresh design.
- The result is `{ name, cached, schema }`. `cached` is `true` when it came from the cache.
- When a **new** schema is generated (not served from the cache), an example Markdown document is
  pushed to the Open WebUI chat as a ` ```markdown ` code block. It is built from the schema's
  descriptions (each property becomes a heading, nested objects recurse) — no LLM call is made for
  the example.

The generated schema looks like:

```json
{
  "type": "object",
  "description": "Contact information for a person. Tone: professional. Register: formal. Mood: warm.",
  "properties": {
    "name":  { "type": "string", "description": "The name of the person" },
    "email": { "type": "string", "description": "The email address of the person" },
    "phone": { "type": "string", "description": "The phone number of the person" },
    "bio":   { "type": "object", "description": "A short biography section", "properties": { "summary": { "type": "string" } } }
  },
  "required": ["name", "email", "phone"],
  "images": [
    { "key": "photo", "description": "A headshot of the person, shown next to the name" }
  ]
}
```

The `images` array is only present when the document should contain images. Each `key` is a short
unique id; the matching image file is supplied at generation time.

### 2. Generate the document

Call `docgen_generate_document`, referencing the cached schema by name (or passing it inline):

```json
{
  "schema_name": "contactInfoSchema",
  "request": "Generate the contact card for Jane Doe, jane@example.com, +886-912-345-678. She is a senior engineer who joined in 2020.",
  "tone": "professional",
  "register": "formal",
  "mood": "warm",
  "open_webui_file_ids": ["<file-id-of-photo>"]
}
```

- `schema_name` references a cached schema; `schema` (a JSON string or object) provides one inline.
  Provide one or the other.
- The agent may call the docling and bookstack MCP tools to retrieve additional content the request
  refers to (for example, a document to summarize or a wiki page to draw from).
- **Images** (optional): supply the image files that match the schema's `images` array, in order:
  - `open_webui_file_ids` — an array of Open WebUI file ids.
  - `terminal_files` — an array of `{ path, name }` for files on the Open Terminal (`path` is the
    directory, `name` the file name, e.g. `{ "path": "/home/user", "name": "image.png" }`).
  - The i-th file is mapped to the i-th `images` key. Each image is downloaded, converted to a
    base64 data URL, and embedded into the Markdown.
- On completion the document is rendered to Markdown, **uploaded to Open WebUI**, and the tool
  returns `{ title, file_id, filename, markdown_chars, images }`. The document content is **not**
  returned and **not** chunked into the chat; the chat gets a `files` event attaching the uploaded
  file plus a status banner.

### 3. Manage the cache

- `docgen_list_schemas` — list the user's cached schemas (name, description, timestamps).
- `docgen_get_schema` (`name`) — get one cached schema, including its full JSON Schema object.
- `docgen_delete_schema` (`name`) — delete one cached schema.

### 4. Open WebUI key

- `docgen_set_open_webui_key` — secure form to store the Open WebUI API key (required for pushing
  documents to the chat). The value is encrypted and never shown back.
- `docgen_check_open_webui_key` — report whether the key is set (presence and timestamp only).

## Notes

- The LLM tier defaults to `fast` (the local model). Override per request with `llm_tier`
  (any `models.json` tier name, e.g. `standard`, `premium`).
- Schemas are per user: one user's cache is never visible to another.
- The Open WebUI API key is required for Open WebUI image downloads and the Markdown upload. Set it
  with `docgen_set_open_webui_key` first; without it the document is still generated but the upload
  is skipped and `file_id` is `null`.
- Terminal images are read directly from the Open Terminal (`GET {OPEN_TERMINAL_URL}/files/view`)
  with `OPEN_TERMINAL_API_KEY`; in multi-user mode the caller's Open WebUI user id is sent as
  `X-User-Id`.
- No document content is pushed to the chat as a code block. A new schema sends a status banner; a
  finished document sends a `files` event (the uploaded Markdown) plus a status banner.
- Open WebUI must forward the chat and message ids with the MCP request for these events to be
  pushed. Without them (or without the stored key), events are skipped and the tool still returns
  its result.
