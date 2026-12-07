# Architecture

## Overview

```text
Markdown + source code
        ↓ Astro build-time collections and validation
Static HTML + CSS + JS + search index + sitemap/RSS
        ↓ deploy artifact or source pull/build on VPS
Nginx serves files over HTTPS
```

There is no production API or database. Public requests read prebuilt files only.

## Source layout

- `src/content/articles/**/*.md`: article source and metadata.
- `src/content.config.ts`: schema and loaders.
- `src/pages/`: route templates; dynamic article/category/tag routes are emitted at build time.
- `src/components/`: navigation, article cards, code copy, search and tools.
- `src/lib/`: site constants and Markdown safety plugins.
- `public/`: images, favicon, manifest and static files.
- `dist/`: disposable build output, not the source of truth.

## Content lifecycle

1. Author edits Markdown locally.
2. Astro validates collection metadata; safety plugin rejects raw HTML and unsafe link schemes.
3. Build filters `status: published` for pages, search index, RSS and sitemap.
4. Git commit records changes and enables rollback.
5. Deploy publishes the entire `dist` artifact; VPS never modifies content.

## Search

Build emits `/search-index.json` from published entries only. The search page downloads the small static index on demand and matches normalized Vietnamese text across title, description, category, tags and article body. Inputs stay in the browser. If the index grows large, move to Pagefind or segmented indexes without adding a backend.

## Tools

Tool forms and formatters execute in the browser. Each generator validates inputs and renders output as text. Download is a Blob; copy uses Clipboard API with fallback where available. No output is automatically executed.

## SEO / static output

Astro sitemap integration emits sitemap for pre-rendered routes. RSS is generated from published posts. Canonical domain is configured in `astro.config.mjs`; changing domain requires updating that file, public metadata, docs and Nginx server name.
