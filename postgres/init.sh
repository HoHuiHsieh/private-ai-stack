#!/bin/bash
# Runs once on first start: one database per service, pgvector enabled in each.
set -euo pipefail

for db in "$KEYCLOAK_DB" "$OPENWEBUI_DB" "$AGENT_DB"; do
  # \gexec is a psql meta-command: it only works on stdin, not with -c.
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<SQL
SELECT 'CREATE DATABASE "$db"' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname='$db')\gexec
SQL
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$db" \
    -c "CREATE EXTENSION IF NOT EXISTS vector;"
done
