# Bài tập DevOps: Cấu hình Nginx Reverse Proxy cho Frontend & Backend API Gateway

## 1. Tình huống nghiệp vụ
Hệ thống E-commerce hiện tại có:
- **Frontend (React)** chạy ở `localhost:3000`
- **Backend API Gateway** chạy ở `localhost:8080`

Cần cấu hình Nginx để phục vụ cả 2 dịch vụ trên cùng một domain (Port `80`):
- Mọi request bắt đầu bằng `/api/` trỏ tới `http://localhost:8080`.
- Các request còn lại (`/`, `/about`, `/products`, ...) trỏ tới `http://localhost:3000`.

---

## 2. File cấu hình Nginx (`/etc/nginx/sites-available/default`)

File cấu hình chuẩn với 2 block `location` được lưu tại [nginx/default](nginx/default):

```nginx
server {
    listen 80 default_server;
    listen [::]:80 default_server;

    server_name domain.com _;

    # 1. Request bắt đầu bằng /api/ -> Backend API Gateway (port 8080)
    location /api/ {
        proxy_pass http://localhost:8080;

        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 2. Các request còn lại -> Frontend (port 3000)
    location / {
        proxy_pass http://localhost:3000;

        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_cache_bypass $http_upgrade;
    }
}
```

### Các bước áp dụng trên VPS (Ubuntu/Debian)
1. Copy hoặc cập nhật file `/etc/nginx/sites-available/default`.
2. Kiểm tra cú pháp cấu hình Nginx:
   ```bash
   sudo nginx -t
   ```
3. Reload lại Nginx để áp dụng cấu hình:
   ```bash
   sudo systemctl reload nginx
   ```

---

## 3. Giải thích các Header và câu hỏi bẫy về `X-Forwarded-For`

### Ý nghĩa các Header khi proxy tới Backend:
- `Host $host`: Giữ nguyên tên miền gốc mà client gửi lên (thay vì bị đổi thành `localhost:8080`), giúp Backend xử lý đúng virtual host, cookie hoặc tạo link callback chính xác.
- `X-Real-IP $remote_addr`: Truyền địa chỉ IP trực tiếp của client kết nối vào Nginx.
- `X-Forwarded-Proto $scheme`: Cho Backend biết client ban đầu kết nối bằng `http` hay `https`.

### Bẫy: Tại sao phải truyền Header `X-Forwarded-For`? Nếu không truyền, Backend sẽ thấy IP của ai?
👉 **Nếu không truyền `X-Forwarded-For` (hoặc `X-Real-IP`), Backend sẽ chỉ nhìn thấy IP của Nginx (`127.0.0.1`)** chứ không thấy IP thật của người dùng (Client).

**Giải thích:**
- Trong kiến trúc Reverse Proxy, người dùng kết nối TCP tới Nginx (cổng `80`), sau đó **chính Nginx** mở một kết nối TCP mới tới Backend (`127.0.0.1:8080`).
- Do đó, ở tầng kết nối mạng (TCP/IP), địa chỉ nguồn (`remote_addr`) mà Backend nhận được là địa chỉ của máy chạy Nginx (`127.0.0.1` nếu chạy cùng VPS).
- Chỉ thị `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` giúp đính kèm chuỗi IP thật của client (và các proxy trung gian nếu có) vào HTTP Header gửi xuống Backend.
- Nhờ có `X-Forwarded-For`, Backend mới có thể ghi log đúng IP người dùng, thực hiện Rate Limiting theo từng IP, chặn IP spam/DDoS, hoặc xác định vị trí địa lý chính xác.

---

## 4. Ghi chú thêm (Bài trước - Bẫy `proxy_pass` khi port 3000 sập)
- Nếu ứng dụng ở port `3000` (hoặc `8080`) bị sập, Nginx không kết nối được tới upstream (`Connection refused`) và sẽ trả về mã lỗi **`502 Bad Gateway`**.

---

## 5. Cấu trúc thư mục
- [nginx/default](nginx/default): File cấu hình Nginx Reverse Proxy với 2 block `location` (`/api/` và `/`).
- [app/server.js](app/server.js): Server Node.js tối giản mô phỏng Frontend chạy ở port `3000`.
- [backend/server.js](backend/server.js): Server Node.js tối giản mô phỏng Backend API Gateway chạy ở port `8080`, in ra các header (`Host`, `X-Real-IP`, `X-Forwarded-For`) và `socketRemoteAddress` để kiểm chứng.
- [docker-compose.yml](docker-compose.yml): Cấu hình tham khảo dựng nhanh môi trường test bằng Docker.
- [.gitignore](.gitignore): Loại trừ `node_modules/`, `.env`, file log, build output và file hệ thống/IDE.
