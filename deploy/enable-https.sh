#!/bin/sh
set -eu

# Wait for both public resolvers to see the new server before requesting a certificate.
for resolver in 1.1.1.1 8.8.8.8; do
  for host in anymamac.ru www.anymamac.ru; do
    addresses=$(dig +time=3 +tries=1 +short @"$resolver" "$host" A | grep -E '^[0-9]+(\.[0-9]+){3}$' | sort -u || true)
    if [ "$addresses" != "62.109.30.61" ]; then
      echo "Waiting for DNS: $host via $resolver"
      exit 0
    fi
  done
done

certbot certonly --non-interactive --agree-tos --register-unsafely-without-email \
  --webroot -w /var/www/anyma-acme -d anymamac.ru -d www.anymamac.ru \
  --deploy-hook 'systemctl reload nginx'

config=/etc/nginx/sites-enabled/anyma.conf
backup=/etc/nginx/anyma-http.conf.bak
cp "$config" "$backup"
cp /opt/anyma/current/deploy/anyma.https.nginx.conf "$config"
if ! nginx -t; then
  cp "$backup" "$config"
  exit 1
fi
systemctl reload nginx
systemctl disable --now anyma-https-setup.timer
echo "HTTPS enabled"
