# TuanTQ Server Playbook

Cẩm nang tiếng Việt về Linux, VPS, command line, Docker và triển khai web. Website được pre-render thành HTML tĩnh bằng Astro; bài viết là Markdown trong Git; các generator chạy trong trình duyệt và không gửi input lên server.

**Production URL:** `https://server.tuantq.online`  
**Repository:** `tqt97/server.tuantq.online`

## Điểm nổi bật

- Trang chủ, thư viện bài, category/tag, search không dấu, bài liên quan và điều hướng trước/sau.
- TOC, reading progress, syntax highlighting và copy code có trạng thái phản hồi.
- Generator Nginx, Apache VirtualHost, Docker Compose, Certbot và lệnh find/regex.
- Bài mẫu về setup VPS, Docker, Nginx nhiều domain, SSL, tìm file/regex, package Linux và xử lý 502.
- Sitemap, robots, RSS, Open Graph, favicon, manifest, dark/light mode và responsive layout.
- Không có backend, database, tài khoản public hoặc trang CMS ghi file trên VPS.

## Yêu cầu

- Node.js 22.12+ (hoặc phiên bản Node được Astro hiện hành hỗ trợ) và npm.
- Git.
- Để deploy: VPS Ubuntu/Debian, Nginx và domain trỏ về VPS; Docker là tùy chọn.

## Chạy local

```bash
git clone https://github.com/tqt97/server.tuantq.online.git
cd server.tuantq.online
npm ci
npm run dev
```

Mở URL hiển thị bởi Astro, thường là `http://localhost:4321`.

## Viết bài mới

1. Copy file `src/content/articles/_template.md` vào category phù hợp.
2. Điền front matter; đặt `status: draft` khi đang viết.
3. Chạy `npm run dev` để xem trước.
4. Chạy `npm run validate:content` và `npm run build`.
5. Chuyển status sang `published`, cập nhật ngày, commit và push.

Draft bị loại khỏi danh sách, trang public, search index, sitemap và RSS.

## Build và preview production

```bash
npm run validate:content
npm run build
npm run test:browser
npm run preview
```

Output tĩnh nằm trong `dist/`. Thư mục này được Nginx phục vụ trực tiếp.

`npm run test:browser` chạy smoke test trên Chromium sau khi build; cần cài browser bằng `npx playwright install chromium` một lần trên máy author.

## Deploy lên VPS

Hướng dẫn đầy đủ: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Tóm tắt: trỏ DNS, clone repo, `npm ci`, build, cấu hình Nginx root tới `dist/`, `nginx -t`, cấp SSL với Certbot.

## Security model

- Không có server-side runtime/admin. Người đọc chỉ tải static assets.
- Không nhập hoặc commit secrets, SSH keys, access tokens hay `.env` thật.
- Raw HTML trong Markdown bị chặn; link scheme nguy hiểm bị từ chối khi build.
- Generators validate dữ liệu và chỉ xuất text để review/copy; không thực thi command.
- Đọc [docs/SECURITY.md](docs/SECURITY.md) trước khi thêm plugin hoặc renderer.

## Tài liệu

- [Kiến trúc](docs/ARCHITECTURE.md)
- [Đặc tả](docs/SPEC.md)
- [Quy chuẩn nội dung](docs/CONTENT_RULES.md)
- [Authoring local](docs/AUTHORING.md)
- [Triển khai VPS](docs/DEPLOYMENT.md)
- [Backup/restore](docs/BACKUP_RESTORE.md)
- [Roadmap](docs/ROADMAP.md)
- [Quy tắc agent](AGENTS.md)

## License

MIT; nội dung có thể trích nguồn theo từng bài. Xem [LICENSE](LICENSE).
