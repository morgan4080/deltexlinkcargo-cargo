#!/usr/bin/env bash
set -Eeuo pipefail
umask 027

if [[ $EUID -ne 0 ]]; then
  echo "Run this provisioning script with sudo." >&2
  exit 1
fi

[[ $(/opt/node/bin/node -p 'process.versions.node.split(".")[0]') == 24 ]]
for command in curl flock pg_dump pg_restore python3 systemd-run visudo; do
  command -v "$command" >/dev/null
done
systemctl is-active --quiet postgresql.service

base=/srv/deltexlinkcargo
service_user=deltexlinkcargo
deploy_user=deltex-deploy
deploy_home=/home/$deploy_user
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
config=/etc/deltexlinkcargo
if (( $# > 1 )); then
  echo 'Usage: sudo bash deploy/setup-server.sh [deployment-public-key.pub]' >&2
  exit 1
fi

if [[ ! -e $base/current && ! -L $base/current ]]; then
  for address in 127.0.0.1:1348 127.0.0.1:3107; do
    if ss -H -ltn | awk -v address="$address" -v port="${address##*:}" '
      $4 == address || $4 == "0.0.0.0:" port || $4 == "[::]:" port || $4 == "*:" port { found=1 }
      END { exit !found }
    '; then
      echo "Deployment address $address is already in use." >&2
      exit 1
    fi
  done
fi

if ! id "$service_user" >/dev/null 2>&1; then
  useradd --system --user-group --no-create-home --home-dir "$base/build-home" --shell /usr/sbin/nologin "$service_user"
fi
for directory in "$base" "$base/releases" "$base/uploads" "$base/build-home" "$base/staging" "$base/backups" "$config"; do
  [[ ! -L $directory ]] || { echo "Refusing symlink at $directory." >&2; exit 1; }
done
install -d -m 0750 -o root -g "$service_user" "$base" "$base/releases" "$config"
install -d -m 0750 -o "$service_user" -g "$service_user" "$base/uploads" "$base/build-home"
install -d -m 0700 -o root -g root "$base/staging" "$base/backups"
install -o root -g root -m 0755 "$script_dir/production-deploy.sh" /usr/local/sbin/deltexlinkcargo-deploy
install -o root -g root -m 0600 "$script_dir/operations.sql" "$config/operations.sql"

for service in web cms; do
  install -m 0644 "$script_dir/systemd/deltexlinkcargo-$service.service" /etc/systemd/system/
done

if [[ $# == 1 ]]; then
  IFS=' ' read -r key_type public_key _ < "$1"
  [[ $key_type == ssh-ed25519 && $public_key =~ ^[a-zA-Z0-9+/]+={0,2}$ ]] || {
    echo 'Supply a dedicated Ed25519 public key for this repository.' >&2
    exit 1
  }
  ssh-keygen -lf "$1" >/dev/null
  if ! id "$deploy_user" >/dev/null 2>&1; then
    useradd --system --user-group --no-create-home --home-dir "$deploy_home" --shell /bin/sh "$deploy_user"
  fi
  [[ $(getent passwd "$deploy_user" | cut -d: -f6) == "$deploy_home" ]]
  [[ ! -L $deploy_home && ! -L $deploy_home/.ssh && ! -L $deploy_home/.ssh/authorized_keys ]]
  install -d -m 0755 -o root -g root "$deploy_home" "$deploy_home/.ssh"
  printf 'restrict,command="/usr/bin/sudo -n /usr/local/sbin/deltexlinkcargo-deploy" %s %s\n' \
    "$key_type" "$public_key" > "$deploy_home/.ssh/authorized_keys"
  chown root:root "$deploy_home/.ssh/authorized_keys"
  chmod 0644 "$deploy_home/.ssh/authorized_keys"
  rule=$(mktemp)
  trap 'rm -f -- "$rule"' EXIT
  printf '%s ALL=(root) NOPASSWD: /usr/local/sbin/deltexlinkcargo-deploy ""\n' "$deploy_user" > "$rule"
  visudo -cf "$rule" >/dev/null
  install -m 0440 -o root -g root "$rule" /etc/sudoers.d/deltexlinkcargo-deploy
  ssh_policy=$(sshd -T -C "user=$deploy_user,addr=127.0.0.1,host=localhost")
  if grep -q '^allowusers ' <<<"$ssh_policy" &&
    ! grep -Fxq "allowusers $deploy_user" <<<"$ssh_policy"; then
    allowlist=/etc/ssh/sshd_config.d/85-deltexlinkcargo-deploy.conf
    [[ ! -e $allowlist && ! -L $allowlist ]]
    printf 'AllowUsers %s\n' "$deploy_user" > "$allowlist"
    chmod 0644 "$allowlist"
    if ! sshd -t ||
      ! sshd -T -C "user=$deploy_user,addr=127.0.0.1,host=localhost" | grep -Fx "allowusers $deploy_user" >/dev/null; then
      rm -f -- "$allowlist"
      echo 'The deployment account could not be added to the SSH allowlist.' >&2
      exit 1
    fi
    systemctl reload ssh.service
  fi
fi

bash "$script_dir/database.sh"
systemctl daemon-reload
systemctl enable deltexlinkcargo-cms.service deltexlinkcargo-web.service
