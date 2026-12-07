---
title: "Nginx 502 Bad Gateway: lần theo upstream"
description: "Quy trình xác định app chết, port sai, bind nhầm địa chỉ hoặc Docker network lệch khi Nginx trả 502."
category: "Troubleshooting"
tags: ["nginx", "502", "docker", "network", "debug"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 6
order: 6
---

## 502 biểu thị điều gì?

Nginx đã nhận request nhưng không lấy được phản hồi hợp lệ từ upstream. Thường gặp: process app không chạy, upstream port sai, Nginx không tới được container, hoặc app đóng kết nối.

## 1. Xem error log đúng thời điểm

```bash
sudo tail -n 100 /var/log/nginx/error.log
sudo journalctl -u nginx --since '10 minutes ago' --no-pager
```

Các cụm `connect() failed (111: Connection refused)`, `host not found in upstream`, `upstream timed out` gợi ý các nhánh điều tra khác nhau.

## 2. Gọi upstream trực tiếp từ nơi Nginx chạy

```bash
curl -v http://127.0.0.1:18080/
sudo ss -lntp | grep ':18080'
```

Nếu curl thất bại ngay trên host, lỗi nằm ở app/port trước khi tới domain/TLS.

## 3. Kiểm tra container/app

```bash
docker compose ps
docker compose logs --tail=150 app
docker compose port app 3000
```

Đối chiếu host port và container port. Trong Docker, app thường phải listen `0.0.0.0` bên trong container để container port có thể được publish; trong khi host-side published port có thể bind `127.0.0.1`.

## 4. Nginx cũng chạy trong Docker?

`127.0.0.1` bên trong Nginx container là chính container Nginx. Nếu app và Nginx ở cùng Docker network, dùng service name và container port, ví dụ `http://app:3000`.

```bash
docker network inspect <network-name>
docker compose exec nginx getent hosts app
```

## 5. Validate và reload sau khi sửa

```bash
sudo nginx -t
sudo systemctl reload nginx
curl -I https://app.example.com
```

Nếu reload không sửa lỗi, quay lại error log và kiểm tra app health. Tăng timeout chỉ hợp lý khi request thực sự cần thời gian dài; nó không sửa upstream đang tắt.
