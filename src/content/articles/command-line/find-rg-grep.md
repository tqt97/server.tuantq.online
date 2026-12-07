---
title: "Tìm file và dò nội dung bằng find, grep, ripgrep"
description: "Chọn đúng lệnh để tìm file theo tên, lọc theo thời gian hoặc tìm regex trong nội dung trên Linux."
category: "Command line"
tags: ["find", "grep", "ripgrep", "regex", "linux"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 12
featured: true
order: 4
---

## Chọn công cụ theo mục tiêu

- `find`: tìm file/thư mục theo tên, loại, quyền, kích thước, thời gian; có sẵn trên Linux/macOS nhưng một số option khác nhau.
- `grep`: tìm text/regex trong file; gần như luôn có sẵn.
- `rg` (ripgrep): tìm nhanh trong cây source code, bỏ qua `.gitignore` mặc định; cần cài package `ripgrep`.

## Preflight trước khi tìm

- Xác nhận thư mục đích bằng `pwd` và `ls -ld`; bắt đầu từ `/var/www/app` hoặc `/var/log/nginx`, không bắt đầu từ `/` nếu chưa có lý do.
- Dùng account có quyền đọc tối thiểu. Thêm `sudo` chỉ cho đúng path cần đọc, vì output log/config có thể chứa credential.
- Quote pattern và path. Không nối input người dùng trực tiếp vào một lệnh shell.

```bash
pwd
ls -ld /var/www/app /var/log/nginx
command -v find grep rg
```

## Tìm file theo tên với find

```bash
find /var/www -type f -iname '*.conf' -print
```

- `/var/www`: thư mục bắt đầu tìm.
- `-type f`: chỉ file thường; dùng `d` cho directory.
- `-iname`: không phân biệt hoa thường.
- Pattern đặt trong quote để shell không tự mở rộng `*` trước khi `find` nhận.

Tìm file lớn hơn 100 MiB:

```bash
find /var/log -type f -size +100M -print
```

Tìm file sửa trong 2 ngày gần đây:

```bash
find /var/www -type f -mtime -2 -print
```

Tìm nhưng bỏ qua thư mục build/cache để giảm IO:

```bash
find /var/www/app -path '*/node_modules' -prune -o -path '*/.git' -prune -o -type f -name '*.log' -print
```

## Tìm nội dung bằng grep

```bash
grep -RInE --exclude-dir=.git -- 'listen[[:space:]]+80' /etc/nginx
```

`-R` đệ quy, `-I` bỏ binary, `-n` in số dòng, `-E` dùng extended regex, `--` kết thúc options để pattern bắt đầu bằng dấu `-` không bị hiểu thành option.

## Dò source code bằng ripgrep

```bash
rg -n --hidden -g '!.git/**' -g '!node_modules/**' 'TODO|FIXME' ./src
```

`rg` hỗ trợ regex và tôn trọng ignore files; `--hidden` bao gồm file ẩn. Thêm `-g` để loại thư mục sinh tự động.

Đọc log mà không in quá nhiều output:

```bash
rg -n -i --max-count 50 'error|timeout|failed' /var/log/nginx/error.log
```

`--max-count` giới hạn số dòng match trên mỗi file; giới hạn phạm vi trước khi bỏ option này trên máy có log lớn.

Cài trên Ubuntu/Debian:

```bash
sudo apt update
sudo apt install ripgrep
rg --version
```

## Regex cơ bản

| Pattern | Ý nghĩa |
|---|---|
| `^ERROR` | Dòng bắt đầu bằng `ERROR` |
| `\.log$` | Kết thúc bằng `.log` |
| `foo|bar` | Khớp `foo` hoặc `bar` khi dùng extended regex |
| `[0-9]+` | Một hoặc nhiều chữ số |
| `api/v[0-9]+` | Ví dụ version path |

Dấu `.` trong regex là ký tự bất kỳ, cần escape thành `\.` nếu muốn chấm literal.

## Giới hạn và khác biệt nền tảng

- GNU `find` trên Linux có option không có trong BSD `find` trên macOS; tránh copy `-printf` sang macOS mà không kiểm tra.
- `grep -P` phụ thuộc build và không nên dùng trong hướng dẫn portable nếu POSIX/ERE đáp ứng được.
- Regex phức tạp có thể tốn CPU; giới hạn root directory và loại thư mục nặng.
- Tìm trong `/` có thể tạo nhiều permission denied và tải IO; bắt đầu từ thư mục hẹp.
- Quote shell pattern để tránh wildcard bị mở rộng ngoài dự kiến.

## Debug command không ra kết quả

```bash
command -v rg
echo 'ERROR request failed' | grep -nE 'ERROR|WARN'
find ./path -maxdepth 2 -type f -print | head
```

Xác nhận tool tồn tại, thử pattern trên input nhỏ, kiểm tra root path và permissions trước khi tăng phạm vi tìm kiếm.

## Verify và rollback

Các lệnh trong bài chỉ đọc, nên rollback là dừng lệnh đang chạy bằng `Ctrl+C` và không xóa file kết quả. Nếu lệnh được dùng làm đầu vào cho script khác, lưu pattern và root path vào review cùng output để tránh chạy lại trên phạm vi rộng hơn dự kiến.

## Nguồn tham khảo

- [GNU findutils manual](https://www.gnu.org/software/findutils/manual/html_mono/find.html)
- [GNU grep manual](https://www.gnu.org/software/grep/manual/grep.html)
- [ripgrep User Guide](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md)
