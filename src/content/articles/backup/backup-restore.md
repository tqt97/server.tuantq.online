---
title: "Backup và restore production: kiểm chứng trước khi cần"
description: "Thiết kế backup cho config, file và database với checksum, retention, test restore và rollback rõ ràng trên VPS Linux."
category: "Backup & Recovery"
tags: ["backup", "restore", "mysql", "postgresql", "linux", "disaster-recovery"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 14
featured: true
order: 10
---

## Backup không đồng nghĩa với restore được

Một file `.tar.gz` tồn tại chưa chứng minh hệ thống có thể phục hồi. Backup production phải trả lời được:

- Backup cái gì, tại thời điểm nào và bằng tool nào?
- Có nằm khác disk/khác máy/khác account với source không?
- Có checksum, retention và encryption phù hợp không?
- Đã restore thử trên môi trường cô lập chưa?
- RPO/RTO là bao nhiêu và ai chịu trách nhiệm thao tác?

## Phạm vi và preflight

Bài tập trung vào config, static/upload files và MySQL/PostgreSQL. Không copy lệnh vào production trước khi thay path, database name, user và destination bằng giá trị thật.

```bash
hostname -f
date -Is
df -hT
sudo du -sh /etc/nginx /etc/systemd/system /var/www 2>/dev/null
```

Destination backup phải khác filesystem với source. Nếu chỉ lưu trên cùng VPS, backup vẫn mất khi disk/VPS hỏng. Các lệnh dưới đây giả định bạn chạy bằng user backup/deploy có home riêng; thay `$HOME` nếu workflow dùng path khác.

## Backup config và file ứng dụng

Tạo thư mục staging có permission chặt, sau đó archive các path đã xác định. Không archive toàn bộ `/` và không đưa secret vào tên file.

```bash
backup_dir="$HOME/backups/example"
install -d -m 0700 "$backup_dir"
sudo tar --xattrs --acls -czf - \
  /etc/nginx /etc/systemd/system /etc/example > "$backup_dir/config-$(date +%F).tar.gz"
tar -tzf "$backup_dir/config-$(date +%F).tar.gz" | head -n 50
```

Nếu shell không hỗ trợ biến trong tên file như mong đợi, gán `backup_date` rồi dùng cùng một tên cho mọi bước. Kiểm tra archive trước khi upload.

Backup upload/static files:

```bash
sudo tar --xattrs --acls -czf - \
  /var/www/example/shared/uploads > "$backup_dir/uploads-$(date +%F).tar.gz"
sha256sum "$backup_dir"/*.tar.gz
```

## Database backup nhất quán

### MySQL/MariaDB

> **Cảnh báo:** dump có thể chứa dữ liệu cá nhân và secret ứng dụng. Lưu file với permission chặt, mã hóa khi chuyển ra ngoài VPS và không paste nội dung dump vào ticket.

```bash
install -d -m 0700 "$backup_dir/mysql"
sudo mysqldump --single-transaction --routines --triggers --events \
  --databases example_production | tee "$backup_dir/mysql/example-$(date +%F).sql" >/dev/null
chmod 0600 "$backup_dir/mysql"/*.sql
sha256sum "$backup_dir/mysql"/*.sql
```

`--single-transaction` phù hợp nhất với InnoDB và không thay thế kiểm tra lock/DDL của workload thực tế.

### PostgreSQL

```bash
install -d -m 0700 "$backup_dir/postgres"
sudo -u postgres pg_dump --format=custom example_production > "$backup_dir/postgres/example-$(date +%F).dump"
chmod 0600 "$backup_dir/postgres"/*.dump
pg_restore --list "$backup_dir/postgres/example-$(date +%F).dump" | head -n 30
```

Với PostgreSQL, custom format cho phép `pg_restore` chọn schema/object khi restore. Ghi lại version major của database vì compatibility có thể khác.

## Copy ra storage khác

Upload qua kênh đã kiểm soát và verify checksum ở cả hai đầu. `rsync` không mã hóa nếu không chạy qua SSH; bucket/object storage cần policy private, encryption và lifecycle rõ ràng.

```bash
cd "$backup_dir"
sha256sum *.tar.gz mysql/*.sql postgres/*.dump > checksums.sha256
chmod 0600 checksums.sha256
rsync -av --checksum "$backup_dir/" backupuser@backup.example:/srv/backups/example/
ssh backupuser@backup.example 'cd /srv/backups/example && sha256sum -c checksums.sha256'
```

Không đặt password trong command line. Dùng SSH key/agent hoặc cơ chế credential của storage, đồng thời hạn chế quyền destination chỉ ghi/đọc đúng prefix backup.

## Test restore cô lập và verify

Restore test phải chạy trên VM/container/database riêng, không trỏ nhầm production. Kiểm tra archive trước:

```bash
tar -tzf /path/to/config-2026-12-07.tar.gz >/dev/null
sha256sum -c /path/to/checksums.sha256
```

Với MySQL, tạo database test rỗng và restore vào đó:

```bash
mysql -e 'CREATE DATABASE restore_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;'
mysql restore_test < example-2026-12-07.sql
mysql -e 'SELECT COUNT(*) FROM restore_test.example_table;'
```

Với PostgreSQL:

```bash
createdb restore_test
pg_restore --exit-on-error --dbname=restore_test example-2026-12-07.dump
psql restore_test -c '\dt'
```

Kết quả restore cần có timestamp, duration, size và smoke test của ứng dụng; chỉ exit code `0` chưa chứng minh dữ liệu nghiệp vụ đúng.

## Retention và failure modes

| Sự cố | Nguyên nhân cần kiểm tra |
|---|---|
| Backup thành công nhưng restore fail | Dump không nhất quán, thiếu extension/plugin, version lệch |
| File backup cùng disk với source | Không có khả năng phục hồi khi disk/VPS mất |
| Backup quá lớn | Log/cache bị đưa nhầm vào scope, retention sai |
| Checksum lệch | Copy lỗi, file bị thay đổi sau checksum hoặc destination không đáng tin |
| Database restore thiếu object | Thiếu routine/trigger/event hoặc dump user/schema chưa đủ |

## Rollback và nguồn tham khảo

Restore là thay đổi dữ liệu có thể phá hủy. Trước khi restore production, chụp snapshot/backup hiện trạng, dừng write theo runbook, xác nhận database đích hai lần và có người review. Không dùng `DROP DATABASE`, `rm -rf` hoặc `docker volume rm` như bước mặc định.

- [MySQL mysqldump](https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html)
- [PostgreSQL backup and restore](https://www.postgresql.org/docs/current/backup.html)
- [GNU tar manual](https://www.gnu.org/software/tar/manual/)
- [rsync documentation](https://rsync.samba.org/documentation.html)
