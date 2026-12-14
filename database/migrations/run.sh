#!/bin/sh
set -eu

for migration in /migrations/*.sql; do
  version=${migration##*/}
  psql -X -v ON_ERROR_STOP=1 -v "version=$version" -v "migration=$migration" <<'SQL'
BEGIN;
SELECT pg_advisory_xact_lock(681420);
CREATE TABLE IF NOT EXISTS schema_migrations (
    version text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
);
SELECT NOT EXISTS (SELECT FROM schema_migrations WHERE version = :'version') AS pending
\gset
\if :pending
    \i :migration
    INSERT INTO schema_migrations (version) VALUES (:'version');
\endif
COMMIT;
SQL
done
