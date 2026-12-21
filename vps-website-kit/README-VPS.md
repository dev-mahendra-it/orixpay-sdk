# ORIXPAY VPS Deployment & External Website Guide

Host your ORIXPAY gateway once on any Ubuntu/Debian VPS and connect unlimited websites, extensions, and AI-built apps to it.

## 1. VPS Hosting Steps
1. Upload the ORIXPAY folder to your VPS (e.g. `/var/www/orixpay`).
2. Copy `.env.vps.example` to `.env` and update `APP_URL=https://pay.yourdomain.com`, `JWT_SECRET`, `ENCRYPTION_KEY`.
3. Run `bash vps-setup.sh` (uses PM2 to keep `server.js` running 24/7).
4. Copy `nginx-orixpay.conf` to `/etc/nginx/sites-available/orixpay`, symlink to `sites-enabled`, reload Nginx, and enable HTTPS:
   `sudo certbot --nginx -d pay.yourdomain.com`
5. Login to `https://pay.yourdomain.com/dashboard` -> Payment Settings -> connect your UPI ID + FamApp / Yes Bank mailbox.

## 2. Connect Any External Website
See `demo-website/index.html` and `ORIXPAY-AI-INTEGRATION.md`.
