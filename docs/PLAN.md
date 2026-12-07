# Implementation plan

## Phase 0 — Baseline

- Astro + TypeScript + content collection schema.
- Product docs, safety plugin, formatting/lint workflow.
- CI checks for content/build.

## Phase 1 — Reader

- Home, article, categories, tags, search and command catalog.
- Dark/light theme, TOC, copy, code highlighting and responsive layouts.
- Sitemap, RSS, robots, canonical metadata, icons and 404.

## Phase 2 — Authoring quality

- Markdown template, draft filtering, validation script, link checks.
- CI validates front matter, slug uniqueness, links and build output.
- Local preview/publish/rollback guide.

## Phase 3 — Generators

- Nginx reverse proxy, Docker Compose, Apache VirtualHost, SSL helper, find/regex builder.
- Pure formatter functions and input validation.
- Add fixtures for representative/edge values.

## Phase 4 — VPS deployment

- Nginx static serving, DNS/Certbot setup, security/cache headers.
- Manual deploy then optional GitHub Actions artifact deployment.
- Atomic releases and rollback instructions.

## Phase 5 — Expansion

- More commands/packages, systemd, UFW, backup, monitoring and troubleshooting.
- PWA/offline only after validating actual need and cache behavior.

## Definition of Done

- Reader route has static HTML and unique SEO metadata.
- Any new command explains scope, permissions, impact and verification.
- Any generator validates input and exposes copy/download feedback.
- Draft stays out of public output/search/sitemap/RSS.
- Docs and sample config match actual app output.
- `npm run validate:content`, `npm run check`, and `npm run build` pass.
