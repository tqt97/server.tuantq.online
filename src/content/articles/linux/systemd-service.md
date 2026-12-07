---
title: "Tạo systemd service production cho ứng dụng web"
description: "Thiết kế unit file có user riêng, environment rõ ràng, restart policy, health verification và rollback an toàn."
category: "VPS & Linux"
tags: ["linux", "systemd", "deploy", "service", "security"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 13
featured: true
order: 9
---

## Mục tiêu

Chạy một web app như service có lifecycle rõ ràng: start sau boot, restart khi process lỗi, log vào journal, chạy bằng user không phải root và có thể rollback unit/config. Bài dùng app mẫu lắng nghe `127.0.0.1:3000`; thay path, user và command theo runtime thật.

## Điều kiện trước

- Ứng dụng đã chạy được thủ công bằng user runtime.
- Binary/runtime path là absolute path, ví dụ `/usr/bin/node` hoặc `/usr/local/bin/php`.
- App có health endpoint hoặc ít nhất có cách kiểm tra port.
- Có quyền sudo và console recovery nếu service làm web ngừng hoạt động.

```bash
id deploy
command -v systemctl
test -x /var/www/example/current/bin/server
sudo ss -lntp | grep ':3000'
```

Không đặt secret trực tiếp vào unit file hoặc Git. Dùng file environment có permission chặt và service account riêng.

## Tạo user và thư mục runtime

Nếu user đã tồn tại, bỏ qua bước tạo. Không cấp shell login hoặc sudo cho service account nếu không cần.

> **Cảnh báo:** tạo user/path là thay đổi hệ thống. Xác nhận tên `example` chưa bị app khác dùng và review ownership trước khi chạy.

```bash
sudo useradd --system --home /var/lib/example --shell /usr/sbin/nologin example
sudo install -d -o example -g example -m 0750 /var/lib/example
sudo install -d -o root -g example -m 0750 /etc/example
```

Kiểm tra ownership trước khi start:

```bash
sudo stat -c '%A %U:%G %n' /var/www/example/current /etc/example
```

## Unit file tối thiểu có hardening

Tạo `/etc/systemd/system/example.service` bằng editor đã review. Các hardening option cần test với app; không thêm mù quáng nếu app cần ghi vào path khác.

```ini
[Unit]
Description=Example web application
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=example
Group=example
WorkingDirectory=/var/www/example/current
EnvironmentFile=-/etc/example/example.env
ExecStart=/var/www/example/current/bin/server --host 127.0.0.1 --port 3000
Restart=on-failure
RestartSec=5s
TimeoutStopSec=30s
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true

[Install]
WantedBy=multi-user.target
```

`ProtectSystem=full` vẫn cho phép service đọc hệ thống nhưng hạn chế ghi vào các vùng hệ thống; nếu app cần ghi upload/cache, dùng `ReadWritePaths=` cho đúng directory thay vì tắt toàn bộ hardening.

## Nạp, start và verify

> **Cảnh báo:** `enable --now` vừa bật service khi boot vừa start ngay lập tức. Chạy sau khi unit đã được review, `systemd-analyze verify` pass và port/health endpoint đã xác định.

```bash
sudo systemd-analyze verify /etc/systemd/system/example.service
sudo systemctl daemon-reload
sudo systemctl enable --now example.service
sudo systemctl status example.service --no-pager
sudo journalctl -u example.service -b --no-pager -n 100
```

Expected state là `active (running)`, process thuộc user `example`, và không có restart loop. Xác nhận endpoint từ host:

```bash
curl -fsS -o /dev/null -w 'status=%{http_code}\n' http://127.0.0.1:3000/health
sudo ss -lntp | grep ':3000'
```

## Deploy version mới

Dùng thư mục release bất biến và symlink `current` để rollback nhanh. Trước khi đổi symlink, build/test release mới và giữ release cũ.

> **Cảnh báo downtime:** `systemctl stop/start` có thể làm app ngừng phục vụ. Xác nhận maintenance window hoặc dùng reload/rolling strategy nếu app hỗ trợ.

```bash
sudo systemctl stop example
sudo ln -sfn /var/www/example/releases/2026-12-07 /var/www/example/current
sudo systemctl start example
sudo systemctl is-active example
curl -fsS http://127.0.0.1:3000/health
```

Nếu app hỗ trợ reload không gián đoạn, dùng `reload`; nếu không, `restart` có thể gây downtime. Không xóa release cũ trước khi smoke test và theo dõi log đủ lâu.

## Failure modes

| Triệu chứng | Kiểm tra |
|---|---|
| `status=203/EXEC` | `ExecStart` sai path hoặc file không executable |
| `status=217/USER` | User/group không tồn tại hoặc permission sai |
| Service restart loop | `journalctl -u example -b`, env, working directory, dependency |
| App chạy nhưng Nginx 502 | `ss`, curl localhost, port và bind address |
| App không đọc được env | Permission `/etc/example/example.env`, tên biến và `EnvironmentFile` |

## Rollback

Giữ phiên SSH hiện tại mở, trỏ `current` về release trước, rồi restart và verify health. Nếu unit file mới gây lỗi, khôi phục unit backup, chạy `systemd-analyze verify`, `daemon-reload` và kiểm tra status trước khi đóng phiên.

## Nguồn tham khảo

- [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html)
- [systemd.exec](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html)
- [systemd-analyze](https://www.freedesktop.org/software/systemd/man/latest/systemd-analyze.html)
