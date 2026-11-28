---
name: research-brief
description: Produce a structured research brief that combines biomedical literature (NCBI/PubMed), U.S. device regulatory data (OpenFDA), and internal wiki context (BookStack), then formats it with docgen. Use when asked for a literature review, a device safety brief, or a report that must cite papers and regulatory records.
---

# Research brief (ncbi + openfda + bookstack + docgen)

Combines four MCP servers to build one structured brief:

- **ncbi** — search PubMed and read paper abstracts.
- **openfda** — search U.S. FDA device data (adverse events, recalls, 510(k), PMA, UDI, …).
- **bookstack** — pull internal wiki context (optional).
- **docgen** — design the brief's schema and generate the structured document.

## When to use

- "Write a brief on X: what does the literature say, and are there device safety signals?"
- "Literature review on Y with citations."
- "Summarize the adverse-event reports for device Z and the related papers."

## Workflow

### 1. Literature (ncbi)

- `search_papers` — find the relevant papers:

```json
{ "query": "pacemaker lead fracture", "max_results": 10, "sort": "relevance" }
```

- `get_paper_abstract` (`pmid`) — pull the abstract of each paper you will cite.

### 2. Regulatory data (openfda)

Pick the endpoint(s) that fit the question:

- `search_adverse_events` — device adverse-event reports.
- `search_recall` — device recalls.
- `search_510k` / `search_pma` — approvals and clearances.
- `search_udi` — Unique Device Identifier records.

```json
{ "search": "pacemaker", "limit": 25 }
```

### 3. Internal context (bookstack, optional)

If the question relates to internal policy or notes, search the wiki:

```json
{ "query": "device safety review process {type:page}" }
```

Then `read_page` for the specific pages you need. Skip this step if there is no internal context.

### 4. Generate the brief (docgen)

Design the schema, then generate the brief from the collected material:

```json
{
  "name": "researchBriefSchema",
  "request": "A research brief: summary, key findings from the literature, regulatory/safety signals, and a references section.",
  "tone": "objective",
  "register": "formal",
  "use_cache": true
}
```

```json
{
  "schema_name": "researchBriefSchema",
  "request": "Write the brief from this material.\n\nPapers:\n<ncbi abstracts>\n\nRegulatory:\n<openfda results>\n\nInternal:\n<bookstack notes>"
}
```

The result is the structured brief; docgen also pushes it to the Open WebUI chat as a ` ```json `
code block.

## Notes

- Cite papers by PMID in the references section so they are verifiable.
- The LLM tier defaults to `fast`; override per call with `llm_tier`.
- Each server's credentials (NCBI key, OpenFDA key, BookStack token) are set through their own
  secure-form tools if not already configured.
