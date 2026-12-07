---
title: "Hardening Nginx reverse proxy mà không phá ứng dụng"
description: "Checklist hardening thực tế cho headers, TLS boundary, request limits, hidden files, access logs và verify trước reload."
category: "Web server"
tags: ["nginx", "security", "reverse-proxy", "headers", "hardening"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 13
featured: true
order: 12
---

## Hardening là giảm blast radius, không phải copy một config thần kỳ

Nginx hardening phải dựa trên app thực tế, threat model và cách deploy. Một header sai có thể làm hỏng iframe, CORS hoặc OAuth; một limit quá thấp có thể biến thành outage. Mọi thay đổi cần test trên hostname/staging trước rồi mới reload production.

## Preflight và baseline

```bash
nginx -v
sudo nginx -T > /tmp/nginx-effective.conf
sudo nginx -t
curl -sSI https://app.example.com
```

File `/tmp/nginx-effective.conf` có thể chứa path/config nhạy cảm; xóa sau review và không upload public. Xác định server block thật bằng `server_name`, không chỉnh một file không được include.

## Ẩn file và path không nên public

Trong đúng `server` block, chặn dotfile nhưng cho phép ACME challenge nếu dùng HTTP-01:

```nginx
location ~ /\.(?!well-known) {
    deny all;
    access_log off;
    log_not_found off;
}
```

Không dùng rule này thay cho authorization của app. Kiểm tra cả static path, backup file (`.bak`, `.sql`, `.zip`) và directory listing:

```bash
find /var/www/example/current -type f \( -name '*.bak' -o -name '*.sql' -o -name '*.env' \) -print
```

Xóa khỏi web root hoặc chặn đúng path sau khi xác nhận app không cần chúng; không xóa file production chỉ vì scanner báo.

## Security headers theo dependency

Bắt đầu với headers ít phá vỡ:

```nginx
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
```

Chỉ thêm HSTS sau khi HTTPS hoạt động ổn định trên toàn bộ hostname/subdomain trong scope:

```nginx
add_header Strict-Transport-Security "max-age=31536000" always;
```

Không thêm `includeSubDomains` hoặc `preload` nếu chưa audit toàn bộ subdomain. Không copy `X-Frame-Options: DENY` nếu app cần iframe; chọn policy theo product.

## Request size, timeout và rate limit

Giới hạn request là trade-off giữa abuse resistance và yêu cầu nghiệp vụ:

```nginx
client_max_body_size 5m;
client_header_timeout 15s;
client_body_timeout 15s;
send_timeout 30s;
```

Đo upload/API thật trước khi hạ limit. Timeout không thay thế việc sửa upstream chậm; đặt quá thấp có thể làm request hợp lệ fail.

Rate limit chỉ nên áp dụng vào endpoint phù hợp, tránh login/API có traffic burst hợp lệ:

```nginx
limit_req_zone $binary_remote_addr zone=login_limit:10m rate=5r/m;

location = /login {
    limit_req zone=login_limit burst=10 nodelay;
    proxy_pass http://127.0.0.1:18080;
}
```

Nếu có CDN/load balancer, `$remote_addr` có thể là proxy; chỉ cấu hình real IP sau khi xác định danh sách proxy tin cậy.

## TLS và proxy headers

TLS termination cần thống nhất với app để tránh redirect loop và sai scheme:

```nginx
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
```

App chỉ nên trust `X-Forwarded-*` từ proxy đã biết. Không để client tự quyết định scheme hoặc client IP nếu Nginx đứng sau nhiều proxy chưa được cấu hình trust boundary.

## Verify trước và sau reload

> **Cảnh báo:** không reload config chưa test. Giữ SSH/console fallback khi thay đổi TLS, listener hoặc firewall liên quan.

```bash
sudo nginx -t
sudo systemctl reload nginx
sudo systemctl is-active nginx
curl -sSI https://app.example.com
curl -sS -o /dev/null -w 'status=%{http_code} tls=%{ssl_verify_result}\n' https://app.example.com/health
```

`curl` write-out variable về TLS không giống nhau giữa version; nếu không in được, dùng `openssl s_client` hoặc `curl -v` để kiểm tra. Verify thêm status của static asset, login/OAuth callback, upload và WebSocket nếu app có dùng.

## Failure modes và rollback

| Triệu chứng | Khả năng |
|---|---|
| App mất CSS/JS | CSP/header hoặc static location sai |
| OAuth redirect loop | `X-Forwarded-Proto`/trusted proxy sai |
| Upload bị 413 | `client_max_body_size` thấp hơn contract |
| WebSocket 400/close | Thiếu Upgrade/Connection hoặc timeout |
| ACME challenge 404 | Rule dotfile/location chặn `.well-known` |

Rollback bằng cách khôi phục file config/commit trước, chạy `nginx -t`, rồi reload. Không xóa toàn bộ `nginx.conf` hoặc disable mọi site để chữa một server block lỗi.

## Nguồn tham khảo

- [Nginx security controls](https://nginx.org/en/docs/http/ngx_http_headers_module.html)
- [Nginx request limiting](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html)
- [OWASP Secure Headers Project](https://owasp.org/www-project-secure-headers/)
