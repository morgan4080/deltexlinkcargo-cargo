#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
config=/etc/deltexlinkcargo
secret(){ openssl rand -hex 32; }
sql(){ runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 "$@"; }
if [[ ! -f $config/cms.env && ! -f $config/web.env ]]; then
  [[ -z $(sql -Atc "SELECT rolname FROM pg_roles WHERE rolname IN ('deltexlinkcargo_cms','deltex_freight_app')") ]]
  [[ -z $(sql -Atc "SELECT datname FROM pg_database WHERE datname='deltexlinkcargo'") ]]
  cms=$(secret)
  web=$(secret)
  cat > "$config/cms.env" <<EOF
HOST=127.0.0.1
PORT=1348
DATABASE_HOST=127.0.0.1
DATABASE_PORT=5432
DATABASE_NAME=deltexlinkcargo
DATABASE_USERNAME=deltexlinkcargo_cms
DATABASE_PASSWORD=$cms
APP_KEYS=$(secret),$(secret),$(secret),$(secret)
ADMIN_JWT_SECRET=$(secret)
API_TOKEN_SALT=$(secret)
TRANSFER_TOKEN_SALT=$(secret)
ENCRYPTION_KEY=$(secret)
JWT_SECRET=$(secret)
STRAPI_TELEMETRY_DISABLED=true
EOF
  cat > "$config/web.env" <<EOF
STRAPI_URL=http://127.0.0.1:1348
PORTAL_ORIGIN=https://deltexlinkcargo.com
NEXT_PUBLIC_PORTAL_ORIGIN=https://deltexlinkcargo.com
FREIGHT_DATABASE_URL=postgresql://deltex_freight_app:$web@127.0.0.1:5432/deltexlinkcargo
TRUST_NGINX=true
LOCAL_HTTP=false
EOF
  sql <<EOF
CREATE ROLE deltexlinkcargo_cms LOGIN PASSWORD '$cms';
CREATE ROLE deltex_freight_app LOGIN PASSWORD '$web';
CREATE DATABASE deltexlinkcargo;
REVOKE ALL ON DATABASE deltexlinkcargo FROM PUBLIC;
GRANT CONNECT ON DATABASE deltexlinkcargo TO deltexlinkcargo_cms,deltex_freight_app;
EOF
fi
for f in "$config/web.env" "$config/cms.env"; do
  [[ -f $f && ! -L $f ]]
  chown root:deltexlinkcargo "$f"
  chmod 0640 "$f"
done
sql -d deltexlinkcargo -c 'GRANT USAGE, CREATE ON SCHEMA public TO deltexlinkcargo_cms'
sql -d deltexlinkcargo --single-transaction < freight.sql
if [[ $(sql -d deltexlinkcargo -Atc "SELECT to_regclass('public.up_users') IS NOT NULL") == t ]]; then
  sql -d deltexlinkcargo -v cms_user=deltexlinkcargo_cms --single-transaction -f - < operations.sql
fi
