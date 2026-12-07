---
title: "Hardening SSH và UFW mà không tự khóa VPS"
description: "Quy trình giảm rủi ro SSH, giới hạn firewall, Fail2ban và kiểm tra recovery trước khi áp dụng trên server production."
category: "Security"
tags: ["ssh", "ufw", "security", "fail2ban", "vps"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu Server 24.04 LTS", "Debian 12"]
readingTime: 13
featured: true
order: 13
---

## Mục tiêu và nguyên tắc

Mục tiêu là giảm surface area nhưng luôn giữ đường vào recovery. SSH hardening không chỉ là đổi port; cần key authentication, account ownership, logging, firewall và khả năng phục hồi khi rule sai.

## Preflight bắt buộc

Trước khi sửa SSH/UFW, mở **hai phiên SSH độc lập** và xác nhận console/VNC/recovery của nhà cung cấp. Giữ phiên thứ nhất mở tới khi phiên thứ hai đăng nhập thành công sau mọi thay đổi.

```bash
who
sudo sshd -T | grep -E '^(port|listenaddress|permitrootlogin|passwordauthentication|pubkeyauthentication) '
sudo ufw status numbered
sudo ss -lntp | grep ssh
```

Ghi lại SSH port thật, source IP quản trị nếu có allowlist, security group và snapshot ID.

## Public key và account

Kiểm tra key mà không in private key:

```bash
id deploy
sudo stat -c '%A %U:%G %n' /home/deploy /home/deploy/.ssh /home/deploy/.ssh/authorized_keys
sudo getent passwd deploy
```

`authorized_keys` nên thuộc đúng user, không writable bởi group/others. Không gửi private key qua chat, không lưu private key trong server và không thêm user vào sudo nếu workflow không cần.

## Chọn SSH policy theo khả năng recovery

Trong `/etc/ssh/sshd_config.d/10-hardening.conf`, thay `deploy` và policy theo hệ thống:

```text
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AllowUsers deploy
```

> **Cảnh báo lockout:** chỉ tắt password login sau khi key login của user quản trị đã test trong phiên mới. Nếu có automation dùng password hoặc account khác, audit chúng trước.

Validate trước reload:

```bash
sudo sshd -t
sudo systemctl reload ssh
sudo systemctl status ssh --no-pager
```

Không restart SSH thay cho reload nếu không cần. Reload giữ các session hiện tại trong nhiều trường hợp và giảm risk, nhưng vẫn phải verify phiên mới.

## UFW theo default deny

> **Cảnh báo thay đổi firewall:** thêm allow rule cho SSH thật trước khi đặt deny incoming. Custom port trong ví dụ phải thay bằng port từ `sshd -T`.

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp comment 'SSH'
sudo ufw allow 80/tcp comment 'HTTP'
sudo ufw allow 443/tcp comment 'HTTPS'
sudo ufw status numbered
```

Chỉ enable sau khi output có đúng SSH/HTTP/HTTPS:

```bash
sudo ufw enable
sudo ufw status verbose
```

Nếu SSH chỉ quản trị từ một IP tĩnh, có thể giới hạn source sau khi xác nhận IP không thay đổi:

```bash
sudo ufw allow from 203.0.113.10 to any port 22 proto tcp comment 'Admin SSH'
```

Không copy allowlist IP mẫu; sai IP sẽ tự khóa chính bạn.

## Fail2ban và giới hạn kỳ vọng

Fail2ban là lớp giảm brute-force, không thay thế key auth và firewall:

```bash
sudo apt install fail2ban
sudo systemctl enable --now fail2ban
sudo fail2ban-client status
sudo fail2ban-client status sshd
```

Kiểm tra jail dùng đúng log backend và không ban nhầm NAT/shared office IP. Nếu dùng custom SSH port, jail phải đọc đúng port/log của daemon.

## Verify end-to-end

Từ máy quản trị thứ hai:

```bash
ssh -o PreferredAuthentications=publickey deploy@203.0.113.20
```

Trên server:

```bash
sudo journalctl -u ssh --since '15 minutes ago' --no-pager
sudo ufw status numbered
sudo ss -lntup
```

Kỳ vọng: key login thành công, root/password policy đúng, chỉ port cần thiết public và log không có authentication failure bất thường.

## Rollback và sự cố

- Mất phiên mới nhưng phiên cũ còn: không đóng phiên cũ; kiểm tra `sshd -t`, policy và UFW rule.
- `sshd -t` fail: khôi phục file `.conf` mới, test lại rồi reload.
- Mất SSH hoàn toàn: dùng console/recovery, `ufw status numbered`, thêm đúng SSH rule hoặc tạm disable UFW, sau đó sửa nguyên nhân.
- Không xóa toàn bộ `/etc/ssh` và không flush firewall khi chưa có console.

## Nguồn tham khảo

- [Ubuntu OpenSSH server](https://documentation.ubuntu.com/server/how-to/security/openssh-server/)
- [Ubuntu firewall documentation](https://documentation.ubuntu.com/server/how-to/security/firewalls/)
- [Fail2ban documentation](https://www.fail2ban.org/wiki/index.php/Main_Page)
