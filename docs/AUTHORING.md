# Local authoring guide

## Setup

```bash
git clone https://github.com/tqt97/server.tuantq.online.git
cd server.tuantq.online
npm ci
npm run dev
```

Open the local URL from Astro. VS Code's Markdown preview and Markdown toolbar extensions can be used; there is no public admin/CMS.

## Create a post

1. Copy `src/content/articles/_template.md` into the best category folder.
2. Choose a unique lowercase filename using hyphens.
3. Fill front matter and keep `status: draft` until reviewed.
4. Write the article using `docs/CONTENT_RULES.md`.
5. Preview locally. Validate links and code fences; test generator-related examples.
6. Run `npm run validate:content`, `npm run check`, `npm run build`.
7. Set `status: published`, set publication/update date, then commit and push.

## Edit or delete

Edit the Markdown file, update `updatedAt`, preview and build. Delete by removing the source file in Git; the diff and history provide recovery. If the slug changes, add a redirect in the site's redirect map and keep canonical/links updated.

## Images

Store optimized, licensed images in `public/images/` or a post-specific assets folder supported by the build. Use descriptive alt text, avoid huge source images and do not include EXIF/private location data.

## Draft safety

Never assume a `noindex` meta tag protects drafts. Draft files must be excluded at build time from page routes, search index, RSS and sitemap.
