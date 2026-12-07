---
title: "Package Linux hữu ích cho quản trị VPS"
description: "Danh sách công cụ nhỏ giúp kiểm tra HTTP, JSON, DNS, process, disk và tìm kiếm source code."
category: "VPS & Linux"
tags: ["linux", "packages", "ubuntu", "cli"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 9
order: 7
---

## Cài theo nhu cầu, không cài theo danh sách

Trên Ubuntu/Debian, package name thường giống tên binary nhưng không phải lúc nào cũng vậy. Cài từng nhóm cần dùng và xác nhận package từ repository chính thức.

## Preflight package và repository

Trước khi cài, xác nhận distro, repository và dung lượng còn lại. Tránh chạy `apt install` qua một pipe từ Internet hoặc thêm repository chưa review.

```bash
cat /etc/os-release
apt-cache policy
df -h /var
```

```bash
sudo apt update
sudo apt install curl jq ripgrep fd-find tree htop ncdu lsof dnsutils rsync tmux
```

Trên Ubuntu, package `fd-find` thường cung cấp binary `fdfind`; có thể tạo alias `fd` nếu cần. Kiểm tra:

```bash
command -v curl jq rg fdfind tree htop ncdu lsof dig rsync tmux
```

Kiểm tra binary thuộc package nào khi cần audit nguồn cài đặt:

```bash
dpkg -S "$(command -v jq)"
apt-cache policy jq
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

## Khi không cần package nữa

Không gỡ package chỉ vì chưa dùng trong một phiên SSH; một package có thể là dependency của tool khác. Nếu cần thu hồi, xem dependency và trạng thái trước:

```bash
apt-cache rdepends --installed jq
dpkg -s jq
```

Chỉ thực hiện `apt remove` sau khi xác nhận package không còn cần cho ứng dụng hoặc runbook. Với production, ghi lại package/version và tạo snapshot hoặc rollback plan trước thay đổi.

## Lỗi thường gặp và rollback

Nếu package không có trong repository, kiểm tra distro và repository trước khi thêm nguồn ngoài. Khi một package gây lỗi, giữ phiên SSH hiện tại, xem lịch sử APT và khôi phục package/version đã biết thay vì chạy `autoremove` hàng loạt.

## Nguồn tham khảo

- [Debian Administrator's Handbook — package management](https://www.debian.org/doc/manuals/debian-handbook/sect.package-management.en.html)
- [Ubuntu Server documentation](https://documentation.ubuntu.com/server/)
- [APT package management](https://manpages.debian.org/bookworm/apt/apt.8.en.html)
