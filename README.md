# Bài tập DevOps: Nginx Reverse Proxy & HTTPS (Let's Encrypt / Certbot)

## Mục lục
- [Phần 1 & 2: Cấu hình Nginx Reverse Proxy (Frontend & Backend API Gateway)](#phần-1--2-cấu-hình-nginx-reverse-proxy-frontend--backend-api-gateway)
- [Phần 3: Cấu hình HTTPS với Let's Encrypt & Certbot](#phần-3-cấu-hình-https-với-lets-encrypt--certbot)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)

---

## Phần 1 & 2: Cấu hình Nginx Reverse Proxy (Frontend & Backend API Gateway)

### 1. Tình huống nghiệp vụ
Hệ thống E-commerce có:
- **Frontend (React)** chạy ở `localhost:3000`
- **Backend API Gateway** chạy ở `localhost:8080`

Cấu hình Nginx phục vụ cả 2 trên cùng 1 domain (Port `80`) tại [nginx/default](nginx/default):
- `/api/` trỏ tới `http://localhost:8080`
- Các request còn lại (`/`, `/about`, `/products`, ...) trỏ tới `http://localhost:3000`

### 2. Giải thích `proxy_pass`, Header và các câu hỏi bẫy
- **`proxy_pass`**: Chuyển tiếp request từ cổng `80` của Nginx tới dịch vụ phía sau (`localhost:3000` / `localhost:8080`) và trả response về cho client. Nếu ứng dụng ở port `3000` bị sập, Nginx sẽ trả về mã lỗi **`502 Bad Gateway`** (`Connection refused`).
- **Bẫy `X-Forwarded-For`**: Nếu không truyền `X-Forwarded-For` (hoặc `X-Real-IP`), Backend sẽ chỉ nhìn thấy IP của Nginx (`127.0.0.1`) thay vì IP thật của client, vì Nginx là bên trực tiếp mở kết nối TCP tới Backend.

---

## Phần 3: Cấu hình HTTPS với Let's Encrypt & Certbot

### 1. Chuỗi lệnh cài đặt `certbot` và `python3-certbot-nginx` trên Ubuntu
```bash
sudo apt update
sudo apt install -y certbot python3-certbot-nginx
```

### 2. Lệnh cấp phát SSL tự động cho `api.my-ecommerce.com` và tự cấu hình Nginx
```bash
sudo certbot --nginx -d api.my-ecommerce.com
```
*(Nếu muốn chạy không tương tác, có thể thêm `--non-interactive --agree-tos -m admin@my-ecommerce.com --redirect`).*

### 3. Cấu hình Nginx bằng tay cho HTTPS (Port 443)
File mẫu đầy đủ được lưu tại [nginx/api.my-ecommerce.com.conf](nginx/api.my-ecommerce.com.conf):

```nginx
# Chuyển hướng HTTP (Port 80) -> HTTPS (Port 443)
server {
    listen 80;
    listen [::]:80;
    server_name api.my-ecommerce.com;

    return 301 https://$host$request_uri;
}

# HTTPS (Port 443)
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name api.my-ecommerce.com;

    # Trỏ tới chứng chỉ và private key của Let's Encrypt
    ssl_certificate /etc/letsencrypt/live/api.my-ecommerce.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.my-ecommerce.com/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;

    location / {
        proxy_pass http://localhost:8080;

        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
Kiểm tra cú pháp và reload Nginx sau khi cấu hình:
```bash
sudo nginx -t && sudo systemctl reload nginx
```

### 4. Bẫy: Chứng chỉ Let's Encrypt chỉ có hạn 90 ngày — Thiết lập tự động gia hạn (renew) trên Linux như thế nào?

Có 2 cách phổ biến trên Linux:

#### Cách 1: Dùng `systemd timer` (Mặc định khi cài `certbot` trên Ubuntu mới)
Khi cài qua `apt` hoặc `snap`, Certbot đã tự tạo sẵn `certbot.timer` chạy định kỳ 2 lần/ngày:
```bash
# Kiểm tra trạng thái systemd timer
sudo systemctl status certbot.timer

# Xem lịch chạy tiếp theo
sudo systemctl list-timers | grep certbot

# Kiểm tra giả lập quá trình renew (không ghi đè chứng chỉ thật)
sudo certbot renew --dry-run
```

#### Cách 2: Dùng `cronjob` (`crontab -e`)
Nếu hệ thống không dùng `systemd timer`, thêm cronjob chạy lúc `03:00` sáng hằng ngày (hoặc 2 lần/ngày) và tự reload Nginx khi có chứng chỉ mới:
```bash
sudo crontab -e
```
Thêm dòng sau:
```cron
0 3 * * * /usr/bin/certbot renew --quiet --deploy-hook "systemctl reload nginx"
```
- `--quiet`: Chỉ xuất log khi có lỗi.
- `--deploy-hook "systemctl reload nginx"`: Chỉ reload lại Nginx **khi chứng chỉ thực sự được gia hạn**, tránh reload không cần thiết.

---

## Cấu trúc thư mục
- [nginx/default](nginx/default): Cấu hình Nginx Reverse Proxy (2 block `location`: `/api/` và `/`).
- [nginx/api.my-ecommerce.com.conf](nginx/api.my-ecommerce.com.conf): Cấu hình Nginx HTTPS thủ công (Port `443`) cho `api.my-ecommerce.com`.
- [scripts/setup-ssl.sh](scripts/setup-ssl.sh): Script tổng hợp các lệnh cài đặt Certbot, cấp SSL và kiểm tra gia hạn trên Ubuntu.
- [app/server.js](app/server.js): Server Node.js mô phỏng Frontend ở port `3000`.
- [backend/server.js](backend/server.js): Server Node.js mô phỏng Backend API Gateway ở port `8080`.
- [docker-compose.yml](docker-compose.yml): Cấu hình tham khảo dựng môi trường test nhanh bằng Docker.
- [.gitignore](.gitignore): Loại trừ `node_modules/`, `.env`, `*.pem`, `*.key`, `*.crt`, file log và file hệ thống/IDE.
