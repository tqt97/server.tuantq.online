---
title: "Nginx 502 Bad Gateway: lần theo upstream"
description: "Quy trình xác định app chết, port sai, bind nhầm địa chỉ hoặc Docker network lệch khi Nginx trả 502."
category: "Troubleshooting"
tags: ["nginx", "502", "docker", "network", "debug"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 9
order: 6
---

## 502 biểu thị điều gì?

Nginx đã nhận request nhưng không lấy được phản hồi hợp lệ từ upstream. Thường gặp: process app không chạy, upstream port sai, Nginx không tới được container, hoặc app đóng kết nối.

## Preflight và decision tree

Ghi lại thời điểm bắt đầu lỗi, URL bị ảnh hưởng, release gần nhất và một request ID nếu hệ thống có log correlation. Không restart hoặc xóa container trước khi lấy log; hành động đó có thể làm mất bằng chứng.

| Dấu hiệu trong error log | Nhánh kiểm tra đầu tiên |
|---|---|
| `connection refused` | Process không listen, port sai hoặc service vừa restart |
| `host not found in upstream` | DNS/service name hoặc Docker network |
| `upstream timed out` | App chậm, dependency chậm hoặc timeout không phù hợp |
| `no live upstreams` | Tất cả upstream trong upstream group đang unhealthy |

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

Expected output tối thiểu là status HTTP hoặc lỗi kết nối rõ ràng. `connection refused` khác `timeout`: lỗi đầu thường cho thấy không có listener, lỗi sau thường cần kiểm tra network/filter hoặc app không trả lời.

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

## Verify sau khi khắc phục

Kiểm tra theo ba lớp: upstream trực tiếp, Nginx local và public hostname:

```bash
curl -fsS -o /dev/null -w 'upstream=%{http_code}\n' http://127.0.0.1:18080/health
curl -fsS -o /dev/null -w 'nginx=%{http_code}\n' -H 'Host: app.example.com' http://127.0.0.1/
curl -fsS -o /dev/null -w 'public=%{http_code}\n' https://app.example.com/health
```

Thay endpoint theo ứng dụng. Nếu upstream `200` nhưng public vẫn `502`, tập trung vào server block, Docker network, header hoặc Nginx worker log.

## Rollback và bằng chứng

Nếu lỗi bắt đầu ngay sau deploy, rollback image/release theo runbook đã biết và giữ lại log trước/sau rollback. Không xóa volume hoặc chạy prune để chữa 502; 502 là lỗi đường đi tới upstream, không phải bằng chứng dữ liệu Docker hỏng.

## Nguồn tham khảo

- [Nginx proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)
- [Docker Compose networking](https://docs.docker.com/compose/how-tos/networking/)
- [curl write-out variables](https://curl.se/docs/manpage.html#-w)
