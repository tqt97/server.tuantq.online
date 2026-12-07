---
title: "Docker Compose production: healthcheck, rollout và rollback"
description: "Xây Compose stack có env file, dependency health, network private, named volume và quy trình deploy có kiểm chứng."
category: "Docker"
tags: ["docker", "compose", "deploy", "healthcheck", "rollback"]
status: "published"
publishedAt: 2026-12-07
updatedAt: 2026-12-07
distro: ["Ubuntu 24.04", "Debian 12"]
readingTime: 14
featured: true
order: 11
---

## Mục tiêu và mô hình

Một Compose file production không chỉ là `image` và `ports`. Nó cần biểu diễn dependency, readiness, restart policy, network boundary, persistent data và cách verify sau deploy.

Mô hình mẫu:

```text
Internet → Nginx host → app:3000 → db:5432
                         └── private app_net
```

Chỉ Nginx publish port public. Database không publish port ra host nếu không có yêu cầu vận hành rõ ràng.

## Preflight

- Docker Engine và Compose plugin đã được cài từ nguồn tin cậy.
- Có `.env` hoặc env file ngoài Git, permission chỉ cho user deploy đọc.
- Đã biết volume nào chứa dữ liệu và đã có backup/restore test.
- Có health endpoint thật, không chỉ kiểm tra process còn sống.

```bash
docker version
docker compose version
docker compose config --services
docker compose config --quiet
docker volume ls
```

## Compose file có dependency và healthcheck

Ví dụ tối giản, thay image/tag/secret/path theo ứng dụng thật:

```yaml
services:
  app:
    image: ghcr.io/example/app:2026.12.07
    env_file:
      - .env.production
    environment:
      APP_PORT: "3000"
      DATABASE_HOST: db
    expose:
      - "3000"
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped
    networks:
      - app_net
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://127.0.0.1:3000/health || exit 1"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 20s

  db:
    image: postgres:16.4
    env_file:
      - .env.production
    volumes:
      - db_data:/var/lib/postgresql/data
    restart: unless-stopped
    networks:
      - app_net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $$POSTGRES_USER -d $$POSTGRES_DB"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  db_data:

networks:
  app_net:
    driver: bridge
```

`depends_on` chỉ điều phối thứ tự và health condition trong Compose; nó không thay thế retry logic trong app. Healthcheck command phải tồn tại trong image: image không có `wget` thì dùng tool có sẵn hoặc tạo endpoint/checker phù hợp.

## Env và secret

Không commit `.env.production`. Kiểm tra file và quyền trước khi start:

```bash
test -r .env.production
stat -c '%A %U:%G %n' .env.production
grep -Ev '^[[:space:]]*(#|$)' .env.production | sed -E 's/=.*/=<redacted>/'
```

Không dùng `docker compose config` rồi paste output công khai vì rendered config có thể chứa giá trị environment sau interpolation.

## Deploy có kiểm chứng

> **Cảnh báo:** `up -d` có thể recreate container và tạo gián đoạn. Chụp backup database, ghi image tag/digest hiện tại và giữ cách rollback trước khi deploy.

```bash
docker compose images
docker compose ps
docker compose pull
docker compose config --quiet
docker compose up -d
docker compose ps
docker compose logs --tail=100 app
```

Kiểm tra health và endpoint từ lớp ngoài cùng:

```bash
docker inspect --format '{{.State.Health.Status}}' "$(docker compose ps -q app)"
curl -fsS -o /dev/null -w 'status=%{http_code}\n' https://app.example.com/health
```

Nếu app cần migration, chạy migration theo bước riêng có backup và lock policy; không nhét migration destructive vào healthcheck hoặc restart loop.

## Rollback image

Ghi lại tag/digest trước deploy. Khi release mới lỗi, sửa Compose file về tag/digest cũ đã biết, validate rồi pull/up lại:

```bash
docker compose config --quiet
docker compose pull app
docker compose up -d --no-deps app
docker compose ps
docker compose logs --tail=100 app
```

Rollback image không tự rollback database migration. Nếu schema đã đổi không tương thích ngược, phải dùng migration rollback/runbook riêng hoặc restore database test đã được xác minh.

## Failure modes

| Triệu chứng | Điều tra |
|---|---|
| App `unhealthy` | Chạy health command trong container, kiểm tra port/bind và dependency |
| App start trước database | Kiểm tra `depends_on`, `pg_isready`/equivalent và retry logic |
| Volume mất dữ liệu | Xác nhận volume name/project name; không chạy prune/rm volume |
| Port conflict | `ss -lntp`, bỏ publish DB hoặc đổi mapping đã review |
| Container restart loop | `docker compose logs`, exit code, env bắt buộc, permission và image entrypoint |

## Nguồn tham khảo

- [Compose file reference](https://docs.docker.com/reference/compose-file/)
- [Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/)
- [Docker Compose production](https://docs.docker.com/compose/how-tos/production/)
