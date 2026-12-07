---
title: "Checklist thiết lập VPS Ubuntu mới"
description: "Các bước kiểm tra user, SSH, cập nhật hệ thống, timezone và UFW trước khi deploy website."
category: "VPS & Linux"
tags: ["vps", "ubuntu", "ssh", "ufw", "security"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu Server 24.04 LTS"]
readingTime: 12
featured: true
order: 1
---

## Mục tiêu

Checklist này tạo baseline cho một VPS Ubuntu mới: xác nhận máy, cập nhật package, tạo user quản trị, kiểm tra SSH, đặt timezone và cấu hình firewall cơ bản. Thao tác nào có thể làm mất kết nối SSH đều cần làm từ phiên thứ hai và kiểm tra trước khi đóng phiên hiện tại.

> **Phạm vi:** Ubuntu Server 24.04 LTS, dùng `apt` và UFW. Tên service, firewall và package manager có thể khác trên Debian/RHEL/Alpine.

## Preflight recovery

Trước khi đổi SSH, firewall hoặc package kernel, xác nhận bạn còn console/VNC/recovery access từ nhà cung cấp. Ghi lại public IP, SSH port, snapshot ID và người có quyền khôi phục; đây là đường lui nếu khóa nhầm SSH.

```bash
hostname -f
ip -br address
sudo ufw status verbose
sudo sshd -T | grep -E '^(port|listenaddress|passwordauthentication|pubkeyauthentication) '
```

## 1. Xác nhận hệ điều hành và tài nguyên

```bash
cat /etc/os-release
uname -a
uptime
free -h
df -hT
```

Đảm bảo đang SSH vào đúng máy và biết dung lượng đĩa/RAM. Trước khi thay đổi cấu hình mạng, xác nhận IP public và port SSH của nhà cung cấp VPS.

## 2. Cập nhật package

```bash
sudo apt update
sudo apt list --upgradable
sudo apt upgrade
```

`apt update` tải metadata repository; `apt upgrade` cập nhật gói đã cài. Đọc danh sách thay đổi trước khi xác nhận. Nếu kernel hoặc dịch vụ quan trọng được cập nhật, lên kế hoạch reboot và kiểm tra sau reboot.

```bash
sudo apt install -y curl ca-certificates gnupg git unzip jq
```

Cài các tiện ích cơ bản thường dùng. Chưa cài runtime/framework nếu chưa biết ứng dụng cần gì.

## 3. Tạo user deploy riêng

Thay `deploy` bằng user phù hợp. Chỉ chạy nếu user chưa tồn tại.

```bash
sudo adduser deploy
sudo usermod -aG sudo deploy
id deploy
```

Copy SSH public key của bạn vào `/home/deploy/.ssh/authorized_keys` theo hướng dẫn an toàn, sau đó mở phiên terminal thứ hai và thử đăng nhập bằng user mới. Đừng tắt login hiện tại cho tới khi đã xác nhận đăng nhập thành công.

Sau khi copy key, kiểm tra permission mà không in private key:

```bash
sudo stat -c '%A %U:%G %n' /home/deploy /home/deploy/.ssh /home/deploy/.ssh/authorized_keys
sudo getent passwd deploy
```

Không dùng `ssh-copy-id` với private key, không commit `authorized_keys` vào repository, và không tắt password login trước khi public-key login đã được xác nhận trong phiên mới.

## 4. Xác nhận SSH port và cấu hình

```bash
sudo sshd -T | grep -i '^port '
sudo systemctl status ssh --no-pager
```

Ubuntu thường dùng port 22, nhưng VPS có thể đã đổi sang port khác. Lấy port thực tế từ output và cấu hình firewall cho đúng trước khi bật UFW.

Nếu sửa `/etc/ssh/sshd_config`, trước tiên kiểm tra cú pháp:

```bash
sudo sshd -t
```

Chỉ reload SSH sau khi test thành công; giữ phiên SSH hiện tại mở.

## 5. Cấu hình timezone

```bash
timedatectl
sudo timedatectl set-timezone Asia/Ho_Chi_Minh
timedatectl
```

Timezone chỉ điều chỉnh cách hiển thị giờ của hệ thống. Ứng dụng có thể cần timezone riêng trong cấu hình của nó.

## 6. Cấu hình UFW có giữ SSH

Thay `22` bằng SSH port thực tế. Nếu đang dùng custom port, không chạy rule cho port 22 thay thế.

> **Cảnh báo thay đổi firewall:** xác nhận SSH port thật từ `sshd -T`, security group và phiên SSH thứ hai trước khi đặt default policy.

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp comment 'SSH'
sudo ufw allow 80/tcp comment 'HTTP'
sudo ufw allow 443/tcp comment 'HTTPS'
sudo ufw status verbose
```

Khi output hiển thị đúng SSH port và web ports, mới bật firewall:

```bash
sudo ufw enable
sudo ufw status numbered
```

> **Rủi ro khóa truy cập:** nếu bỏ sót SSH port, UFW có thể chặn phiên đăng nhập mới. Luôn xác nhận rule SSH trước khi enable và giữ phiên hiện tại cho tới khi thử được phiên mới.

## 7. Kiểm tra dịch vụ và cổng

```bash
systemctl --failed
sudo ss -lntup
sudo journalctl -p warning -b --no-pager | tail -80
```

Danh sách port giúp phát hiện dịch vụ đang bind vào `0.0.0.0`. App chỉ cần Nginx truy cập nên thường nên bind vào `127.0.0.1` hoặc network nội bộ Docker.

## 8. Checklist trước khi deploy

- [ ] Biết hệ điều hành, IP, SSH port và thông tin truy cập recovery của nhà cung cấp.
- [ ] Có user deploy và đã thử login bằng key trong phiên mới.
- [ ] UFW cho phép SSH port thật, HTTP và HTTPS.
- [ ] Có backup/snapshot VPS hoặc biết cách khôi phục.
- [ ] DNS trỏ đúng IP trước khi cấp SSL.
- [ ] App không expose port nội bộ ra public nếu chỉ cần reverse proxy.
- [ ] Có runbook update, verify và rollback cho ứng dụng.

## Lỗi thường gặp

### Không SSH được sau khi bật UFW

Dùng console/VNC recovery của nhà cung cấp. Xác nhận port SSH và thêm rule phù hợp; không đoán port. Sau khi đăng nhập lại, kiểm tra `sudo ufw status numbered`.

### `apt update` lỗi DNS

```bash
resolvectl status
getent hosts archive.ubuntu.com
ip route
```

Phân biệt lỗi DNS, default route và firewall egress trước khi sửa resolver.

## Rollback

- **UFW:** từ console recovery hoặc phiên SSH còn mở, xem `sudo ufw status numbered`; xóa đúng rule theo số sau khi xác nhận, hoặc tạm `sudo ufw disable` nếu cần khôi phục truy cập khẩn cấp.
- **SSH:** giữ file config backup, chạy `sudo sshd -t` trước reload và giữ phiên hiện tại mở. Nếu mất SSH, dùng console để khôi phục file và restart `ssh`.
- **Package/kernel:** không tự downgrade hàng loạt; dùng snapshot hoặc package version đã ghi lại, rồi verify service và reboot status.

## Nguồn tham khảo

- [Ubuntu Server OpenSSH documentation](https://documentation.ubuntu.com/server/how-to/security/openssh-server/)
- [Ubuntu Server firewall documentation](https://documentation.ubuntu.com/server/how-to/security/firewalls/)
- [Ubuntu packages documentation](https://documentation.ubuntu.com/server/explanation/software/package-management/)
