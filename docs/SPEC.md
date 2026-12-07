# Product specification

## Product

**TuanTQ Server Playbook** is a Vietnamese static handbook for Linux, VPS operations, Docker, web servers and deployment. Domain: `server.tuantq.online`; repository: `tqt97/server.tuantq.online`.

## Goals

- Reduce repeat research by keeping reusable runbooks and generators in Git.
- Teach users what commands do and how to verify outcomes.
- Make published content fast, searchable and SEO-indexable.
- Keep all generator input in the browser and avoid production backend infrastructure.

## Functional requirements

- Static home page, article list/detail, categories, tags, search and 404.
- Article navigation, related articles, generated TOC, copyable highlighted code, reading progress.
- Tool pages for Nginx, Docker Compose, Apache VirtualHost, Certbot and find/regex commands.
- Search public articles by title/description/category/tag/body and normalize Vietnamese diacritics.
- RSS, sitemap, robots, canonical metadata, Open Graph and manifest icons.
- Local Markdown authoring; draft content is excluded from every public index/output.
- Tools validate input, show assumptions, copy/download output and never execute it.

## Non-functional requirements

- SSG pages render useful HTML without JavaScript.
- Mobile-first responsive layout; Vietnamese font fallback on iOS, Android, macOS and Windows.
- Keyboard accessible, visible focus, reduced-motion support, contrast-aware dark/light themes.
- No runtime API/database, CMS, server-side write path, or remote search service.
- Build must fail on invalid front matter, unsafe raw HTML/link protocols, and invalid content structure.

## User journeys

1. Search an error or command, open a relevant article, copy a safe command, run it manually, verify the result.
2. Choose a generator, enter domain/port/path, review output and warnings, copy/download config, validate it on their own VPS.
3. Author creates Markdown locally, previews, validates/builds, commits and deploys.

## MVP acceptance

See [ROADMAP.md](ROADMAP.md) and root `README.md`. At minimum: build-generated routes, search index excludes drafts, tool input validation, safe Markdown processing, SEO files and deploy runbook.
