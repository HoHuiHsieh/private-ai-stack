---
name: db-report
description: Build a structured report from a Postgres database. Orchestrates the pg-query MCP (read rows in plain language) and the docgen MCP (design a report schema and generate the structured report from the rows). Use when asked to summarize, tabulate, or report on data in a database, or to turn query results into a document.
---

# Database report (pg-query + docgen)

Combines two MCP servers: **pg-query** reads rows from a Postgres database in plain language, and
**docgen** designs a report schema and generates the structured report from those rows.

## When to use

- "Give me a report of this month's orders from the database."
- "Summarize the customers table and turn it into a document."
- "Build a KPI report from the sales database."

## Workflow

### 1. Make sure the database is configured (pg-query)

- `pg-query_check_database` — if not configured, call `pg-query_set_database` (secure form for the
  connection URL) first.
- `pg-query_list_tables` — see the tables and columns so you can phrase the queries.

### 2. Pull the data (pg-query)

Call `pg-query_query` for each piece of data the report needs. Ask for aggregates and the specific
rows, not just raw tables:

```json
{ "request": "total orders and revenue per month for the last 6 months" }
```

```json
{ "request": "the top 5 customers by total spend" }
```

Collect the returned rows; they are the report's source data.

### 3. Design the report schema (docgen)

Call `docgen_generate_schema` describing the report's sections:

```json
{
  "name": "salesReportSchema",
  "request": "A sales report: an overview section, a monthly totals table, and a top-customers section.",
  "tone": "professional",
  "register": "formal",
  "use_cache": true
}
```

### 4. Generate the report (docgen)

Call `docgen_generate_document`, referencing the schema and passing the pg-query results as the
content:

```json
{
  "schema_name": "salesReportSchema",
  "request": "Write the sales report from this data:\n<pg-query rows here>"
}
```

The result is the structured report; docgen also pushes it to the Open WebUI chat as a ` ```json `
code block.

## Notes

- pg-query only runs read-only `SELECT`s; it cannot change data.
- The LLM tier defaults to `fast`; override per call with `llm_tier`.
- Keep each `pg-query_query` request focused; combine several small queries rather than one huge
  one, so the report data is clean.
