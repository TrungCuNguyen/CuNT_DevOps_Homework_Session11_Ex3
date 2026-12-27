#!/usr/bin/env bash
set -euo pipefail

DOMAIN="api.my-ecommerce.com"

echo "=== 1. Cập nhật apt và cài đặt Certbot + Nginx plugin trên Ubuntu ==="
sudo apt update
sudo apt install -y certbot python3-certbot-nginx

echo "=== 2. Cấp phát SSL tự động và tự cấu hình Nginx cho ${DOMAIN} ==="
sudo certbot --nginx -d "${DOMAIN}"

echo "=== 3. Kiểm tra tự động gia hạn (dry-run) ==="
sudo certbot renew --dry-run

echo "=== 4. Kiểm tra systemd timer của Certbot ==="
sudo systemctl status certbot.timer --no-pager || true
