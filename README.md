# Bài tập DevOps: Cấu hình Nginx Reverse Proxy cho React Frontend

## 1. Tình huống nghiệp vụ
Ứng dụng E-commerce Frontend (React) đang chạy ở Port `3000` trên VPS. Người dùng cần truy cập trực tiếp qua `http://domain.com` (mặc định Port `80`) thay vì phải gõ `http://domain.com:3000`.

---

## 2. File cấu hình Nginx (`/etc/nginx/sites-available/default`)

File cấu hình chuẩn được lưu tại [nginx/default](nginx/default):

```nginx
server {
    listen 80 default_server;
    listen [::]:80 default_server;

    server_name domain.com _;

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
1. Copy hoặc chỉnh sửa file `/etc/nginx/sites-available/default`.
2. Kiểm tra cú pháp cấu hình Nginx:
   ```bash
   sudo nginx -t
   ```
3. Reload lại Nginx để áp dụng cấu hình mới:
   ```bash
   sudo systemctl reload nginx
   ```

---

## 3. Giải thích ý nghĩa của chỉ thị `proxy_pass`

- **`proxy_pass http://localhost:3000;`** là chỉ thị cốt lõi biến Nginx thành một **Reverse Proxy** (Proxy ngược).
- Khi người dùng gửi HTTP request tới cổng `80` (`http://domain.com`), Nginx không tự xử lý hoặc tìm file tĩnh trực tiếp mà **chuyển tiếp (forward)** toàn bộ request đó tới ứng dụng đang lắng nghe ở `http://localhost:3000` (React app).
- Sau khi ứng dụng ở cổng `3000` xử lý và trả về response, Nginx nhận kết quả đó và gửi ngược lại cho trình duyệt của người dùng. Nhờ vậy, cổng `3000` được ẩn đi phía sau Nginx, người dùng chỉ cần truy cập cổng `80` mặc định.

**Ý nghĩa các header đi kèm:**
- `Host $host`: Giữ nguyên tên miền gốc mà client gọi.
- `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`: Truyền địa chỉ IP thật của người dùng và giao thức (`http`/`https`) xuống ứng dụng phía sau.
- `Upgrade`, `Connection`: Hỗ trợ nâng cấp kết nối lên WebSocket (rất hữu ích cho React Hot Module Replacement khi dev hoặc các tính năng real-time).

---

## 4. Câu hỏi bẫy: Nếu ứng dụng React ở port 3000 bị sập, Nginx sẽ trả về lỗi HTTP Code nào?

👉 Nginx sẽ trả về mã lỗi **`502 Bad Gateway`**.

### Giải thích chi tiết:
- Trong mô hình Reverse Proxy, Nginx đóng vai trò là **Gateway / Proxy** đứng giữa Client và Upstream Server (ứng dụng React tại `localhost:3000`).
- Khi ứng dụng React ở port `3000` bị sập (không chạy hoặc crash), cổng `3000` không còn tiến trình nào lắng nghe.
- Lúc này, Nginx vẫn hoạt động bình thường ở cổng `80` và nhận request từ client, nhưng khi thực hiện `proxy_pass` tới `localhost:3000` thì kết nối bị từ chối (`Connection refused`).
- Vì Nginx không thể nhận được phản hồi hợp lệ từ upstream server nên nó trả về **`502 Bad Gateway`**.

*(Lưu ý phân biệt: Nếu ứng dụng ở port `3000` vẫn sống nhưng xử lý quá lâu vượt quá thời gian chờ `proxy_read_timeout`, Nginx mới trả về **`504 Gateway Timeout`**).*

---

## 5. Cấu trúc thư mục
- [nginx/default](nginx/default): File cấu hình Nginx Reverse Proxy cho `/etc/nginx/sites-available/default`.
- [app/server.js](app/server.js): Server Node.js tối giản mô phỏng ứng dụng Frontend chạy trên port `3000` để test nhanh.
- [docker-compose.yml](docker-compose.yml): Cấu hình tham khảo để dựng môi trường test nhanh bằng Docker.
- [.gitignore](.gitignore): Bỏ qua các file log, `node_modules`, biến môi trường và file hệ thống.
