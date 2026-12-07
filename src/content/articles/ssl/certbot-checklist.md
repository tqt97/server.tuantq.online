---
title: "Checklist cấp và kiểm tra SSL bằng Certbot"
description: "Kiểm tra DNS, Nginx, firewall và tự động gia hạn chứng chỉ Let's Encrypt trên VPS."
category: "Web server"
tags: ["ssl", "tls", "certbot", "nginx", "dns"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 7
order: 5
---

## Điều kiện trước khi xin certificate

- Domain A/AAAA trỏ tới IP VPS đúng; AAAA không được để trỏ vào IPv6 chưa hoạt động.
- Cổng TCP 80 và 443 mở từ Internet tới máy.
- Nginx/Apache có server name khớp domain.
- Domain truy cập HTTP đến đúng website trước khi chạy Certbot.

```bash
dig +short app.example.com A
dig +short app.example.com AAAA
curl -I http://app.example.com
sudo nginx -t
```

## Cấp chứng chỉ cho Nginx

Trên Ubuntu, Certbot có thể được cài qua Snap theo hướng dẫn chính thức hoặc package được distro hỗ trợ. Kiểm tra phiên bản cài đặt và plugin Nginx trước khi chạy.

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

Certbot thường cài timer/systemd job để renew tự động. Xem timer trên máy:

```bash
systemctl list-timers | grep -i certbot
```

## Troubleshooting

### Challenge timeout

Kiểm tra DNS A/AAAA, security group, UFW, port 80 listener và Nginx server block. Nếu dùng Cloudflare proxy, xác minh cấu hình DNS/proxy có tương thích HTTP-01 challenge.

### `unauthorized` hoặc challenge trả sai nội dung

Domain có thể đang tới IP cũ, proxy/CDN trả trang khác, hoặc server block không match hostname. Dùng `curl -v http://<domain>/.well-known/acme-challenge/test` để xem request được xử lý bởi đâu.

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
