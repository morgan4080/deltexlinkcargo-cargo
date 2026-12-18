#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
domain=deltexlinkcargo.com
file=/etc/nginx/sites-available/deltexlinkcargo.conf
enabled=/etc/nginx/sites-enabled/deltexlinkcargo.conf
root=/var/www/deltexlinkcargo-acme
install -d -m 0755 "$root"
if [[ ! -f /etc/letsencrypt/live/$domain/fullchain.pem ]]; then
  [[ ! -e $file && ! -e $enabled ]]
  printf 'server { listen 80; listen [::]:80; server_name %s www.%s; location ^~ /.well-known/acme-challenge/ { root %s; } location / {return 503;} }\n' "$domain" "$domain" "$root" > "$file"
  ln -s "$file" "$enabled"
  nginx -t && systemctl reload nginx
  certbot certonly --non-interactive --webroot -w "$root" --cert-name "$domain" -d "$domain" -d "www.$domain" --deploy-hook "systemctl reload nginx"
fi
install -m 0644 nginx/deltexlinkcargo-cloudflare.conf /etc/nginx/snippets/
install -m 0644 nginx/deltexlinkcargo.conf "$file"
[[ -L $enabled ]] || ln -s "$file" "$enabled"
nginx -t
systemctl reload nginx
