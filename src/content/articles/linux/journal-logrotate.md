---
title: "Điều tra journald và logrotate mà không làm mất bằng chứng"
description: "Quy trình đọc journal, tìm log theo thời gian, kiểm tra logrotate và dọn dung lượng có kiểm soát trên Ubuntu/Debian."
category: "VPS & Linux"
tags: ["linux", "logs", "journald", "logrotate", "troubleshooting"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 12
featured: true
order: 8
---

## Mục tiêu

Bài này giúp trả lời bốn câu hỏi thường gặp khi server có lỗi hoặc đầy disk:

1. Service nào tạo log và lỗi bắt đầu từ thời điểm nào?
2. Log đang nằm trong journald, file text hay file gzip đã rotate?
3. Logrotate có chạy đúng và có giữ đủ lịch sử không?
4. Có thể giải phóng dung lượng nào mà không xóa bằng chứng incident?

## Phạm vi và preflight

Phạm vi là systemd journal và logrotate trên Ubuntu/Debian. Cần quyền đọc journal hệ thống; một số lệnh cần `sudo`. Không chạy lệnh vacuum hoặc xóa file trong lúc chưa lưu lại khoảng thời gian và log liên quan.

```bash
cat /etc/os-release
df -hT /var /var/log
sudo journalctl --disk-usage
sudo systemctl is-active systemd-journald
```

Ghi lại timestamp theo timezone server và timezone của người báo lỗi. Log nên được đối chiếu bằng UTC nếu hệ thống phân tán nhiều region.

## Đọc journal theo service và thời gian

```bash
sudo journalctl -u nginx --since '30 minutes ago' --until 'now' --no-pager
sudo journalctl -u nginx -p warning..alert -b --no-pager
sudo journalctl -u nginx -o short-iso --no-pager | tail -n 100
```

- `-u` giới hạn theo systemd unit.
- `--since/--until` giới hạn cửa sổ điều tra.
- `-p warning..alert` lọc theo priority.
- `-b` chỉ lấy boot hiện tại; dùng `-b -1` để xem boot trước.
- `-o short-iso` giúp sort và đối chiếu timestamp dễ hơn.

Theo dõi realtime chỉ sau khi đã lấy snapshot ban đầu:

```bash
sudo journalctl -fu nginx
```

Dừng bằng `Ctrl+C`; lệnh này không thay đổi journal.

## Tìm log kernel và boot trước

```bash
sudo journalctl -k -b --no-pager | tail -n 100
sudo journalctl -b -1 -p err..alert --no-pager
sudo journalctl --list-boots
```

Nếu `--list-boots` chỉ có boot hiện tại, journal có thể chưa được lưu persistent hoặc đã bị vacuum. Đừng kết luận “không có lỗi” chỉ vì boot trước không còn dữ liệu.

## Phân biệt journal với file log

```bash
sudo journalctl -u nginx --disk-usage
sudo du -sh /var/log/* 2>/dev/null | sort -h
sudo find /var/log -type f -printf '%s %p\n' 2>/dev/null | sort -n | tail -n 20
```

File `.gz` thường là log đã rotate. Đọc mà không giải nén ra disk:

```bash
zgrep -Ein 'error|failed|timeout|denied' /var/log/nginx/error.log.*.gz
```

## Kiểm tra logrotate trước khi dọn

```bash
sudo logrotate -d /etc/logrotate.conf
sudo systemctl status logrotate.timer --no-pager
sudo journalctl -u logrotate.service --since '7 days ago' --no-pager
```

`logrotate -d` là debug mode, không rotate file. Không dùng `-f` trên production nếu chưa biết tác động tới app đang giữ file descriptor.

Kiểm tra policy của một service:

```bash
sudo grep -RInE '^(daily|weekly|rotate|compress|missingok|copytruncate|postrotate)' /etc/logrotate.d/nginx
```

`copytruncate` có thể làm mất một phần log trong khoảng copy; ưu tiên cơ chế reopen log của service khi ứng dụng hỗ trợ.

## Dọn dung lượng có kiểm soát

> **Cảnh báo:** trước khi vacuum, lưu lại mốc thời gian, error log và request ID cần cho incident. Vacuum là thao tác xóa lịch sử journal và không rollback được.

```bash
sudo journalctl --disk-usage
sudo journalctl --vacuum-time=14d
sudo journalctl --disk-usage
```

Chọn retention theo yêu cầu audit và dung lượng, không copy `14d` thành policy chung cho mọi server. Với file log, xử lý theo logrotate policy; không `rm -rf /var/log/*` và không xóa file log đang được ứng dụng ghi.

## Verify và failure modes

| Triệu chứng | Kiểm tra | Cách xử lý an toàn |
|---|---|---|
| `journalctl` báo permission denied | `id`, `sudo journalctl --disk-usage` | Dùng sudo đúng phạm vi, không cấp rộng quyền đọc log cho user không cần |
| Log không có boot trước | `journalctl --list-boots`, `/var/log/journal` | Kiểm tra persistent journal policy; không giả định dữ liệu đã tồn tại |
| File log phình nhanh | `du`, `lsof` và logrotate timer | Xác định producer và policy trước khi rotate/dọn |
| Log mới không xuất hiện sau rotate | `lsof <logfile>`, service status | Dùng reopen/reload đúng service; không kill process mù |

## Rollback và nguồn tham khảo

Không có rollback cho journal đã vacuum. Rollback của thay đổi policy là khôi phục file trong `/etc/logrotate.d/` từ backup/commit, chạy `logrotate -d`, rồi chờ timer hoặc thực hiện thao tác đã review.

- [systemd journalctl](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html)
- [systemd journald.conf](https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html)
- [logrotate manual](https://github.com/logrotate/logrotate/blob/main/logrotate.8)
