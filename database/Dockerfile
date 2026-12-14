FROM postgres:17-alpine

COPY --chmod=0644 init.sql /docker-entrypoint-initdb.d/01-init.sql
COPY --chmod=0644 permissions.sh /docker-entrypoint-initdb.d/02-permissions.sh
