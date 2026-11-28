---
name: doc-to-wiki
description: Import a document at a URL into the BookStack wiki. Orchestrates the docling MCP (convert the document to Markdown) and the bookstack MCP (find the target book/chapter and create the page). Use when asked to add a PDF/DOCX/webpage to the wiki, or to publish a document as a wiki page.
---

# Document to wiki (docling + bookstack)

Combines two MCP servers: **docling** converts a document at a URL into Markdown, and **bookstack**
finds the right place in the wiki and creates the page.

## When to use

- "Add this PDF to the wiki."
- "Import this document as a page in the <book> book."
- "Publish this webpage to the wiki under <chapter>."

## Workflow

### 1. Convert the document (docling)

For a small to medium document, call `convert_document_url`:

```json
{ "url": "https://example.com/guide.pdf", "max_chars": 50000 }
```

For a large document, use `start_document_conversion` → `get_conversion_status` →
`get_conversion_result`. Keep the returned Markdown; it becomes the page content.

### 2. Find the target book or chapter (bookstack)

- `list_books` — find the book (note its `id`).
- `list_chapters` (`book_id`) — if the page belongs to a chapter (note its `id`).

If the user named the book/chapter, search for it instead of listing everything.

### 3. Create the page (bookstack)

Call `create_page` with the docling Markdown as the content. Provide `book_id` or `chapter_id`
(not both), and `markdown` (not `html`):

```json
{
  "name": "Imported guide",
  "book_id": 12,
  "markdown": "<docling markdown here>"
}
```

The page name should reflect the document's title.

## Notes

- The BookStack token is set once with `set_bookstack_token` (secure form) before the other tools
  work.
- If the document is already in the wiki, use `search_content` / `read_page` to update it with
  `update_page` instead of creating a duplicate.
- docling references images by URL rather than embedding them; the wiki page will link to them.
