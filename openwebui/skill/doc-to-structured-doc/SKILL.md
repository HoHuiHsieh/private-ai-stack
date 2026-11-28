---
name: doc-to-structured-doc
description: Turn a document at a URL into a structured document that matches a schema. Orchestrates the docling MCP (convert the document to Markdown) and the docgen MCP (design/reuse a schema and generate the structured document). Use when asked to extract a document's content into a fixed structure, or to reformat a PDF/DOCX/webpage into a schema.
---

# Document to structured document (docling + docgen)

Combines two MCP servers: **docling** converts a document at a URL into Markdown the model can
read, and **docgen** designs a schema and generates the structured document that matches it.

## When to use

- "Turn this PDF into a contact card / report / JSON matching this structure."
- "Extract the fields from this document into a schema."
- "Reformat this webpage into a structured document."

## Workflow

### 1. Get the document content (docling)

For a small to medium document, call `convert_document_url` (it waits for completion):

```json
{ "url": "https://example.com/report.pdf", "max_chars": 50000 }
```

For a large document, use the background flow instead:

1. `start_document_conversion` → returns a `task_id`.
2. `get_conversion_status` (`task_id`) until the status is terminal.
3. `get_conversion_result` (`task_id`, `max_chars`) → the Markdown.

Keep the returned Markdown; it is the source content for the next step. If it is truncated,
re-run with a `page_range` to read the rest.

### 2. Design (or reuse) a schema (docgen)

Call `docgen_generate_schema` with the structure you want. Cache it under a stable `name` so
repeated runs reuse it:

```json
{
  "name": "contactInfoSchema",
  "request": "A contact card: name, email, phone, and a short bio section.",
  "tone": "professional",
  "register": "formal",
  "use_cache": true
}
```

### 3. Generate the structured document (docgen)

Call `docgen_generate_document`, referencing the schema by name and passing the docling Markdown
as the content to draw from:

```json
{
  "schema_name": "contactInfoSchema",
  "request": "Fill the contact card from this document:\n<docling markdown here>"
}
```

The result is the structured document; docgen also pushes it to the Open WebUI chat as a
` ```json ` code block.

## Notes

- The LLM tier defaults to `fast`; override per call with `llm_tier`.
- docgen needs its Open WebUI key set (`docgen_set_open_webui_key`) for the chat push; without it
  the tool still returns the document.
- If the document is in the BookStack wiki instead of a URL, read it with the bookstack MCP
  (`search_content` / `read_page`) in place of docling.
