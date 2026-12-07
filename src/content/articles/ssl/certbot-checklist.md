---
title: "Checklist cấp và kiểm tra SSL bằng Certbot"
description: "Kiểm tra DNS, Nginx, firewall và tự động gia hạn chứng chỉ Let's Encrypt trên VPS."
category: "Web server"
tags: ["ssl", "tls", "certbot", "nginx", "dns"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 10
order: 5
---

## Điều kiện trước khi xin certificate

- Domain A/AAAA trỏ tới IP VPS đúng; AAAA không được để trỏ vào IPv6 chưa hoạt động.
- Cổng TCP 80 và 443 mở từ Internet tới máy.
- Nginx/Apache có server name khớp domain.
- Domain truy cập HTTP đến đúng website trước khi chạy Certbot.
- Có quyền sudo, biết file config đang serve domain và có bản copy/commit để rollback thay đổi Nginx.
- Nếu dùng DNS challenge hoặc CDN, xác định challenge method trước; HTTP-01 cần port 80 truy cập được từ Internet.

```bash
dig +short app.example.com A
dig +short app.example.com AAAA
curl -I http://app.example.com
sudo nginx -t
```

Xác nhận response có đúng `Host` trước khi cấp certificate, đặc biệt khi nhiều site dùng chung IP:

```bash
curl -sS -o /dev/null -w 'status=%{http_code} remote=%{remote_ip}\n' -H 'Host: app.example.com' http://127.0.0.1
```

## Cấp chứng chỉ cho Nginx

Trên Ubuntu, Certbot có thể được cài qua Snap theo hướng dẫn chính thức hoặc package được distro hỗ trợ. Kiểm tra phiên bản cài đặt và plugin Nginx trước khi chạy.

> **Cảnh báo thay đổi config:** `certbot --nginx` có thể tự chỉnh server block, redirect và certificate paths. Backup/commit config trước, đọc prompt và không chạy trên site chưa xác định server block.

```bash
sudo certbot --nginx -d app.example.com
```

Đọc prompt, chọn redirect HTTP→HTTPS khi phù hợp. Certbot sẽ chỉnh Nginx; review thay đổi và chạy test:

```bash
sudo nginx -t
sudo systemctl reload nginx
curl -I https://app.example.com
```

## Xác minh gia hạn

```bash
sudo certbot certificates
sudo certbot renew --dry-run
```

`renew --dry-run` kiểm tra quy trình renewal nhưng không thay thế việc theo dõi expiry. Ghi lại certificate path và ngày hết hạn:

```bash
sudo certbot certificates
sudo openssl x509 -in /etc/letsencrypt/live/app.example.com/cert.pem -noout -dates -issuer -subject
```

Certbot thường cài timer/systemd job để renew tự động. Xem timer trên máy:

```bash
systemctl list-timers | grep -i certbot
```

## Troubleshooting

### Challenge timeout

Kiểm tra DNS A/AAAA, security group, UFW, port 80 listener và Nginx server block. Nếu dùng Cloudflare proxy, xác minh cấu hình DNS/proxy có tương thích HTTP-01 challenge.

### `unauthorized` hoặc challenge trả sai nội dung

Domain có thể đang tới IP cũ, proxy/CDN trả trang khác, hoặc server block không match hostname. Dùng `curl -v http://<domain>/.well-known/acme-challenge/test` để xem request được xử lý bởi đâu.

Không cần tự tạo file challenge thật để debug. Có thể tạo file tạm trong webroot nếu đang dùng `webroot` mode, đọc response bằng `curl`, rồi xóa file tạm sau khi kiểm tra; không đặt credential vào tên hoặc nội dung file.

### Nginx lỗi sau khi Certbot sửa file

```bash
sudo nginx -t
sudo nginx -T | less
```

Nginx không reload cấu hình lỗi. Khôi phục bản backup của site config hoặc sửa syntax, rồi kiểm tra lại trước reload.

### Renewal dry-run thất bại

```bash
sudo certbot renew --dry-run
sudo journalctl -u certbot --since '2 days ago' --no-pager
```

Kiểm tra challenge port, DNS và web server. Không xóa `/etc/letsencrypt` để thử lại; đây là thư mục chứa account/certificate state.

## Rollback thay đổi Nginx

Certbot có thể tạo bản backup khi thay đổi config. Trước khi khôi phục, kiểm tra file nào đang được include và test syntax:

```bash
sudo nginx -T 2>/dev/null | grep -E 'server_name|include|ssl_certificate'
sudo nginx -t
```

Nếu `nginx -t` fail sau khi Certbot chạy, khôi phục bản config đã review hoặc sửa đúng block lỗi rồi test lại. Chỉ reload sau khi test pass; không xóa certificate state để xử lý lỗi config.

## Nguồn tham khảo

- [Certbot instructions](https://certbot.eff.org/instructions)
- [Certbot user guide](https://eff-certbot.readthedocs.io/en/stable/using.html)
- [Let's Encrypt challenge types](https://letsencrypt.org/docs/challenge-types/)
