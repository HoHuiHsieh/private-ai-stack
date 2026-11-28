# Open WebUI skills

Skills that tell the model how to use the stack's MCP servers. Each subfolder is one skill
(a `SKILL.md` with YAML frontmatter: `name` and `description`).

Two kinds live here:

- **Single-server skills** — how to use one MCP server's tools:
  - `docgen/` — design a document schema and generate the structured document.
  - `pg-query/` — query a Postgres database in plain language (read-only).
- **Multi-server skills** — workflows that orchestrate more than one MCP server:
  - `doc-to-structured-doc/` — docling (convert a document) + docgen (schema + structured doc).
  - `db-report/` — pg-query (read rows) + docgen (report schema + report).
  - `research-brief/` — ncbi + openfda + bookstack + docgen (a cited research brief).
  - `doc-to-wiki/` — docling (convert a document) + bookstack (create the wiki page).

The MCP servers themselves are configured in `openwebui/mcp/tool-server-*.json`. A skill is a
playbook for the model; it is not a server.
