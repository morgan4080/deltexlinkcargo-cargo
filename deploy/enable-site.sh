#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
domain=deltexlinkcargo.com
site=deltexlinkcargo
if [[ ${1:-} == --uk ]]; then
  domain=deltexlinkcargo.co.uk
  site=deltexlinkcargo-uk
fi
file=/etc/nginx/sites-available/$site.conf
enabled=/etc/nginx/sites-enabled/$site.conf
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
sed "s/deltexlinkcargo[.]com/$domain/g" nginx/deltexlinkcargo.conf > "$file"
chmod 0644 "$file"
[[ -L $enabled ]] || ln -s "$file" "$enabled"
nginx -t
systemctl reload nginx
