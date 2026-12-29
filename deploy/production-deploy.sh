#!/usr/bin/env bash
set -Eeuo pipefail
umask 027

[[ $EUID == 0 && $# == 0 ]] || { echo 'Use the installed Deltex Link Cargo deploy command.' >&2; exit 1; }

base=/srv/deltexlinkcargo
service=deltexlinkcargo
runtime=/opt/node/bin
config=/etc/deltexlinkcargo
database=deltexlinkcargo
cms=http://127.0.0.1:1348
web=http://127.0.0.1:3107
export PATH="$runtime:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

# The stream contains a release ID on the first line, followed by git archive.
IFS= read -r -n 81 release_id
[[ $release_id =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]{5,79}$ ]] || {
  echo 'Invalid release identifier.' >&2
  exit 1
}
for name in web cms; do
  env_file="$config/$name.env"
  if [[ ! -f $env_file || -L $env_file ]] ||
    [[ $(stat -c '%U:%G:%a' "$env_file") != "root:$service:640" ]] ||
    grep -q 'CHANGE_ME' "$env_file"; then
    echo "Complete $env_file with root:$service ownership and mode 0640." >&2
    exit 1
  fi
done
[[ $(stat -c '%U:%G:%a' "$config") == "root:$service:750" && ! -L $config ]]
[[ $("$runtime/node" -p 'process.versions.node.split(".")[0]') == 24 ]]

exec 9>/run/lock/deltexlinkcargo-production.lock
flock -n 9 || { echo 'A Deltex Link Cargo deployment is already running.' >&2; exit 1; }
release="$base/releases/$release_id"
[[ ! -e $release && ! -L $release ]] || { echo 'Release already exists.' >&2; exit 1; }
previous=
if [[ -L $base/current ]]; then
  previous=$(readlink -e "$base/current")
  [[ $previous == "$base/releases/"* && -d $previous ]]
elif [[ -e $base/current ]]; then
  echo 'The current release path must be a symbolic link.' >&2
  exit 1
fi

stage=$(mktemp -d "$base/staging/release.XXXXXXXX")
activated=false
link="$base/.current.$$"
activate() {
  ln -s -- "$1" "$link"
  mv -Tf -- "$link" "$base/current"
}
wait_for() {
  local url=$1
  for ((attempt=0; attempt<30; attempt++)); do
    if curl --noproxy '*' --silent --fail --max-time 2 "$url" >/dev/null; then return 0; fi
    sleep 1
  done
  echo "Health check failed for $url" >&2
  return 1
}
ensure_operations() {
  # The Strapi user tables exist only after the first CMS start. The SQL file
  # is installed by provisioning, never read from a deploy account's archive.
  local installed
  installed=$(runuser -u postgres -- psql -X -At -d "$database" -c "SELECT EXISTS (SELECT FROM information_schema.columns WHERE table_schema='freight' AND table_name='profiles' AND column_name='signup_site') AND EXISTS (SELECT FROM information_schema.columns WHERE table_schema='freight' AND table_name='email_challenges' AND column_name='site') AND to_regclass('freight.email_challenges') IS NOT NULL AND to_regclass('freight.password_changes') IS NOT NULL AND to_regclass('freight.fx') IS NOT NULL AND to_regclass('freight.product_photos') IS NOT NULL AND to_regclass('freight.invoice_payments') IS NOT NULL AND to_regclass('freight.erasure_requests') IS NOT NULL AND to_regclass('freight.fx_schedule') IS NOT NULL AND to_regclass('freight.mail_activity') IS NOT NULL AND to_regclass('freight.invoices') IS NOT NULL AND to_regclass('freight.orders') IS NOT NULL AND to_regclass('freight.profiles') IS NOT NULL AND to_regclass('freight.staff_access') IS NOT NULL AND EXISTS (SELECT FROM information_schema.columns WHERE table_schema='freight' AND table_name='mail' AND column_name='suppressed')") || return 1
  if [[ $installed != t ]]; then
    echo "Applying Deltex account, permissions, audit and notification migration."
    runuser -u postgres -- psql -X -q -d "$database" --single-transaction -v ON_ERROR_STOP=1 -v cms_user=deltexlinkcargo_cms -f - < "$config/operations.sql" || return 1
  fi
  runuser -u postgres -- psql -X -q -d "$database" -v ON_ERROR_STOP=1 -c 'SET ROLE deltex_freight_app; SELECT p.version,m.suppressed FROM freight.profiles p, freight.mail m, freight.identities i, freight.audit a, freight.staff_access s LIMIT 0;' >/dev/null
}
start_services() {
  systemctl restart "$service-cms.service" &&
    wait_for "$cms/_health" &&
    ensure_operations &&
    systemctl restart "$service-web.service" &&
    wait_for "$web/" &&
    wait_for "$web/login"
}
cleanup() {
  local code=$?
  trap - EXIT
  set +e
  if [[ $code != 0 && $activated == true ]]; then
    echo 'Activation failed. Restoring the previous application release.' >&2
    if [[ -n $previous ]]; then
      activate "$previous" && start_services || echo 'The previous release needs service recovery.' >&2
    else
      systemctl stop "$service-web.service" "$service-cms.service"
      unlink "$base/current"
    fi
  fi
  rm -f -- "$link" "$stage/source.tar.gz" "$stage/database.dump"
  rmdir -- "$stage"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Bound uploads and expand them only as the application account.
head -c 134217729 > "$stage/source.tar.gz"
[[ $(stat -c '%s' "$stage/source.tar.gz") -le 134217728 ]] || { echo 'Archive exceeds 128 MiB.' >&2; exit 1; }
/usr/bin/python3 - "$stage/source.tar.gz" <<'PY'
import sys
import tarfile
from pathlib import PurePosixPath

required = {"package-lock.json", "cms/package-lock.json", "package.json"}
entries = set()
size = 0
with tarfile.open(sys.argv[1], "r:gz") as archive:
    for member in archive:
        path = PurePosixPath(member.name)
        if path.is_absolute() or ".." in path.parts or not (member.isfile() or member.isdir()):
            raise SystemExit(f"Unsafe archive member: {member.name!r}")
        if str(path) in entries:
            raise SystemExit(f"Repeated archive member: {member.name!r}")
        entries.add(str(path))
        size += member.size
        if size > 536870912 or len(entries) > 25000:
            raise SystemExit("Archive exceeds the release extraction limits.")
if not required <= entries:
    raise SystemExit("Archive does not contain both applications and their lockfiles.")
PY
install -d -m 0750 -o "$service" -g "$service" "$release"
runuser -u "$service" -- tar -xzf - --no-same-owner --no-same-permissions -C "$release" < "$stage/source.tar.gz"
runuser -u "$service" -- mkdir -p "$release/cms/public" "$release/cms/config/env/production"
runuser -u "$service" -- rm -rf -- "$release/cms/public/uploads"
runuser -u "$service" -- ln -sT "$base/uploads" "$release/cms/public/uploads"


build() {
  local name=$1 directory=$2
  systemd-run --wait --pipe --collect --service-type=exec \
    --uid="$service" --gid="$service" \
    --property="WorkingDirectory=$directory" --property="EnvironmentFile=$config/$name.env" \
    --property=MemoryMax=3G --property=CPUQuota=200% --property=Nice=10 --property=LimitCORE=0 \
    --setenv="PATH=$PATH" --setenv="HOME=$base/build-home" \
    --setenv=NODE_ENV=production --setenv=NEXT_TELEMETRY_DISABLED=1 \
    /bin/bash -c 'npm ci --include=dev --no-audit --no-fund && npm run build'
}
build cms "$release/cms"
build web "$release"

# Retain a database recovery point before Strapi can apply schema changes.
backup="$base/backups/$release_id.dump"
runuser -u postgres -- pg_dump --port=5432 --format=custom "$database" > "$stage/database.dump"
pg_restore --list "$stage/database.dump" >/dev/null
install -m 0600 "$stage/database.dump" "$backup"
rm -- "$stage/database.dump"

activate "$release"
activated=true
start_services
echo "Deltex Link Cargo release $release_id passed the local origin checks."
