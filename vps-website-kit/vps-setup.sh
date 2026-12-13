#!/usr/bin/env bash
set -e
echo "=== ORIXPAY VPS Setup Helper (pay.yourdomain.com) ==="
npm install --production
if ! command -v pm2 >/dev/null 2>&1; then
  npm install -g pm2
fi
pm2 start ecosystem.config.js || pm2 restart orixpay
pm2 save
echo "ORIXPAY is running on port 3000. Copy nginx-orixpay.conf to /etc/nginx/sites-available/orixpay and run: certbot --nginx -d pay.yourdomain.com"
