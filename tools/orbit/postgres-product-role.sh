#!/bin/sh
set -eu

: "${POSTGRES_USER:?Set the isolated PostgreSQL bootstrap administrator}"
: "${POSTGRES_DB:?Set the bootstrap database}"
: "${ORBIT_PRODUCT_DB_NAME:?Set the isolated product database name}"
: "${ORBIT_PRODUCT_DB_USER:?Set the restricted product database role}"
: "${ORBIT_PRODUCT_DB_PASSWORD:?Set the product database role password}"

case "$ORBIT_PRODUCT_DB_NAME:$ORBIT_PRODUCT_DB_USER" in
  *[!a-z0-9_:]*|:|*:)
    echo 'Product database and role names must use lowercase letters, digits and underscores.' >&2
    exit 1
    ;;
esac
case "$ORBIT_PRODUCT_DB_PASSWORD" in
  ''|CHANGE_ME|*CHANGE_ME*)
    echo 'Replace the product database role password with a private URL-safe secret.' >&2
    exit 1
    ;;
esac

psql -X -v ON_ERROR_STOP=1 \
  --set=orbit_db="$ORBIT_PRODUCT_DB_NAME" \
  --set=orbit_app="$ORBIT_PRODUCT_DB_USER" \
  --set=orbit_password="$ORBIT_PRODUCT_DB_PASSWORD" \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
CREATE ROLE :"orbit_app"
  LOGIN PASSWORD :'orbit_password'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
CREATE DATABASE :"orbit_db" OWNER :"orbit_app";
REVOKE CONNECT ON DATABASE :"orbit_db" FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE :"orbit_db" TO :"orbit_app";
SQL
