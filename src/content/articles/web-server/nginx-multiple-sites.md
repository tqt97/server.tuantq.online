---
title: "Nginx reverse proxy cho nhiều website trên một VPS"
description: "Dùng server_name để phân luồng domain về các app port riêng, kiểm tra cấu hình và thêm HTTPS bằng Certbot."
category: "Web server"
tags: ["nginx", "reverse-proxy", "domain", "docker", "ssl"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 10
featured: true
order: 2
---

## Mô hình

Nhiều website có thể cùng dùng public port 80/443. Nginx chọn `server` block theo hostname trong request rồi proxy về cổng nội bộ khác nhau.

```text
browser → https://app.example.com:443 → Nginx → 127.0.0.1:18080 → app container
browser → https://blog.example.com:443 → Nginx → 127.0.0.1:18081 → app container
```

Ứng dụng không cần chiếm public port riêng. Port upstream có thể khác nhau cho từng site.

## 1. Xác nhận app đang nghe trên port riêng

```bash
sudo ss -lntp
curl -I http://127.0.0.1:18080/
```

Nếu app chạy Docker, ưu tiên bind publish port vào localhost:

```yaml
services:
  app:
    image: example/app:1.0.0
    restart: unless-stopped
    ports:
      - "127.0.0.1:18080:3000"
```

Không dùng `0.0.0.0:18080` nếu port này không cần truy cập trực tiếp từ Internet.

## 2. Tạo server block

Tạo file riêng cho mỗi domain để dễ review và rollback:

```bash
sudo nano /etc/nginx/sites-available/app.example.com
```

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name app.example.com;

    client_max_body_size 5m;

    location / {
        proxy_pass http://127.0.0.1:18080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
        proxy_send_timeout 120s;
    }
}
```

Tạo symlink vào `sites-enabled`:

```bash
sudo ln -s /etc/nginx/sites-available/app.example.com /etc/nginx/sites-enabled/app.example.com
```

Nếu symlink đã tồn tại, không tạo lại. Kiểm tra cấu hình trước khi reload:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

`client_max_body_size` quyết định giới hạn request body của Nginx. Đặt theo nhu cầu ứng dụng thay vì tăng tùy tiện; app có upload lớn cần giới hạn phù hợp ở cả Nginx và backend.

## 3. DNS và HTTPS

Tạo bản ghi A cho `app.example.com` trỏ tới IPv4 VPS; AAAA chỉ tạo nếu VPS có IPv6 hoạt động. Kiểm tra:

```bash
dig +short app.example.com
curl -I http://app.example.com
```

Sau khi HTTP vào đúng app và port 80 public mở, cấp chứng chỉ:

```bash
sudo certbot --nginx -d app.example.com
```

Certbot có thể chỉnh Nginx để dùng certificate và redirect HTTP sang HTTPS. Đọc diff của file sau khi chạy; đừng ghi đè những header/locations cần thiết của app.

```bash
sudo nginx -t
curl -I https://app.example.com
sudo certbot renew --dry-run
```

## 4. Thêm website thứ hai

Tạo `blog.example.com` với upstream khác, ví dụ `127.0.0.1:18081`, rồi lặp quy trình. Không tạo một `server_name _;` làm default proxy cho mọi hostname nếu không chủ đích.

## 502 Bad Gateway

1. Kiểm tra app/container đang chạy: `docker compose ps` hoặc `systemctl status <service>`.
2. Gọi upstream từ VPS: `curl -v http://127.0.0.1:18080/`.
3. Đọc log Nginx: `sudo tail -n 100 /var/log/nginx/error.log`.
4. So sánh port, scheme HTTP/HTTPS, bind address và Docker network.
5. Nếu Nginx ở container khác, `127.0.0.1` là loopback của chính container Nginx; dùng Docker service name trên cùng network.

## Rollback an toàn

Trước khi sửa, lưu bản copy:

```bash
sudo cp /etc/nginx/sites-available/app.example.com /etc/nginx/sites-available/app.example.com.bak
```

Sau khi chỉnh, chạy `sudo nginx -t`; nếu fail, khôi phục backup rồi test lại. Chỉ reload khi test pass.
