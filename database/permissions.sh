#!/bin/sh

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv app_password APP_DB_PASSWORD
CREATE ROLE facilities_app LOGIN PASSWORD :'app_password';
REVOKE CONNECT ON DATABASE facilities FROM PUBLIC;
GRANT CONNECT ON DATABASE facilities TO facilities_app;
GRANT USAGE ON SCHEMA public TO facilities_app;
GRANT SELECT, INSERT, UPDATE (status) ON requests TO facilities_app;
GRANT USAGE ON SEQUENCE requests_id_seq TO facilities_app;
SQL
