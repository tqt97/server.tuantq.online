---
title: "Docker Compose: lệnh vận hành và kiểm tra container"
description: "Các lệnh thường dùng để xem trạng thái, log, cấu hình, network và volume của ứng dụng Compose."
category: "Docker"
tags: ["docker", "compose", "logs", "volume", "troubleshooting"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 8
featured: true
order: 3
---

## Chạy các lệnh từ đúng thư mục

Các lệnh `docker compose` dưới đây cần chạy tại thư mục có `compose.yaml`/`docker-compose.yml`. Nếu dùng nhiều project, đặt `-f /path/to/compose.yaml` rõ ràng để tránh thao tác nhầm stack.

## Trạng thái và log

```bash
docker compose ps
docker compose logs --tail=100
docker compose logs -f app
docker compose top
```

- `ps`: trạng thái và port mapping.
- `logs`: log gần đây; `-f` theo dõi liên tục.
- `top`: process đang chạy trong container.

Nếu service name khác `app`, thay bằng tên trong Compose file.

## Vào container và kiểm tra config

```bash
docker compose exec app sh
docker compose config
docker inspect <container-name>
docker network ls
docker volume ls
```

`docker compose config` render cấu hình cuối cùng sau biến môi trường/interpolation. Kiểm tra output trước khi chia sẻ; có thể chứa thông tin nhạy cảm nếu bạn đã đưa secret trực tiếp vào Compose.

## Cập nhật image có kiểm soát

```bash
docker compose pull
docker compose up -d

docker compose ps
docker compose logs --tail=100
```

Ghim image tag/version thay vì dùng `latest` cho production quan trọng. Trước khi update, đọc changelog image, backup dữ liệu persistent và biết cách quay lại image trước.

## Restart và recreate

```bash
docker compose restart app
docker compose up -d --force-recreate app
```

`restart` khởi động lại container hiện tại; `up --force-recreate` tạo lại container theo config hiện tại. Cả hai có thể gây gián đoạn ngắn.

## Dọn tài nguyên — đọc kỹ trước khi chạy

```bash
docker system df
docker image prune
```

Không chạy `docker system prune -a --volumes` như lệnh dọn mặc định. `--volumes` có thể xóa dữ liệu không còn được container tham chiếu; `-a` xóa nhiều image và làm lần deploy sau phải tải/build lại.

## Volume và backup

Liệt kê mounts của container:

```bash
docker inspect <container-name> --format '{{json .Mounts}}'
```

Backup phải nhất quán với loại dữ liệu. Database cần dump theo công cụ DB hoặc dừng ghi/flush trước snapshot; copy file volume đang thay đổi không luôn tạo ra backup hợp lệ. Lưu bản backup ngoài VPS và thực hiện thử restore.

## Lỗi `port is already allocated`

```bash
sudo ss -lntp | grep ':18080'
docker ps --format 'table {{.Names}}\t{{.Ports}}'
```

Tìm process/container đang sở hữu port; chọn port khác hoặc dừng đúng service sau khi xác nhận chủ sở hữu. Đừng kill process không rõ nguồn gốc.

## Container restart loop

```bash
docker compose ps
docker compose logs --tail=200 app
docker inspect <container-name> --format '{{.State.ExitCode}} {{.State.Error}}'
```

Kiểm tra log đầu tiên, command/entrypoint, file permission, env vars bắt buộc, healthcheck và kết nối dependency. Sửa nguyên nhân rồi `docker compose up -d`; không xóa volume để “reset” trước khi backup.
