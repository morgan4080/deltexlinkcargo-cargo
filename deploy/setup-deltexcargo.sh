#!/usr/bin/env bash
# Run from a reviewed provisioning bundle as root, never from an Actions release.
set -euo pipefail
[[ $EUID == 0 ]]
cd "$(dirname "$0")"
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir "$stage"/{nginx,systemd}
for file in setup-server.sh database.sh production-deploy.sh enable-site.sh freight.sql operations.sql nginx/*.conf systemd/*.service; do
  sed -e 's/deltexlinkcargo/deltexcargo/g' \
      -e 's/Deltex Link Cargo/Deltex Cargo/g' \
      -e 's/deltex_freight_app/deltexcargo_freight_app/g' \
      -e 's/deltex-deploy/deltexcargo-deploy/g' \
      -e 's/:1348\b/:1349/g; s/^PORT=1348$/PORT=1349/' \
      -e 's/:3107\b/:3108/g; s/--port 3107$/--port 3108/' \
      "$file" > "$stage/${file//deltexlinkcargo/deltexcargo}"
done
if grep -RE 'deltexlinkcargo|deltex_freight_app|deltex-deploy|\b(1348|3107)\b' "$stage"; then
  echo "Unresolved primary site references in provisioning bundle" >&2
  exit 1
fi
bash "$stage/setup-server.sh" "$@"
bash "$stage/enable-site.sh"
