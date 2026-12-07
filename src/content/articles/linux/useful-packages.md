---
title: "Package Linux hữu ích cho quản trị VPS"
description: "Danh sách công cụ nhỏ giúp kiểm tra HTTP, JSON, DNS, process, disk và tìm kiếm source code."
category: "VPS & Linux"
tags: ["linux", "packages", "ubuntu", "cli"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 7
order: 7
---

## Cài theo nhu cầu, không cài theo danh sách

Trên Ubuntu/Debian, package name thường giống tên binary nhưng không phải lúc nào cũng vậy. Cài từng nhóm cần dùng và xác nhận package từ repository chính thức.

```bash
sudo apt update
sudo apt install curl jq ripgrep fd-find tree htop ncdu lsof dnsutils rsync tmux
```

Trên Ubuntu, package `fd-find` thường cung cấp binary `fdfind`; có thể tạo alias `fd` nếu cần. Kiểm tra:

```bash
command -v curl jq rg fdfind tree htop ncdu lsof dig rsync tmux
```

## Dùng để làm gì?

| Package/tool | Tác vụ |
|---|---|
| `curl` | Gửi HTTP request, kiểm tra status/header |
| `jq` | Đọc/lọc JSON trong shell |
| `ripgrep` (`rg`) | Tìm nội dung nhanh trong source |
| `fd-find` (`fdfind`) | Tìm file với cú pháp thân thiện |
| `tree` | Xem cấu trúc thư mục |
| `htop` | Quan sát process/CPU/RAM |
| `ncdu` | Tìm thư mục chiếm dung lượng |
| `lsof` | Xem process đang giữ file/socket |
| `dnsutils` (`dig`) | Kiểm tra DNS |
| `rsync` | Đồng bộ file có so sánh thay đổi |
| `tmux` | Giữ phiên terminal khi SSH ngắt |

## Verify phiên bản

```bash
curl --version | head -1
jq --version
rg --version | head -1
dig -v
```

Distro khác có thể dùng tên package khác: Fedora/RHEL dùng `dnf`, Alpine dùng `apk`, macOS dùng Homebrew. Đọc docs của distro trước khi dùng lệnh cài tương ứng.
