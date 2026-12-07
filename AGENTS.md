# Agent and contributor instructions

## Product constraints

- Static-first Astro SSG at `server.tuantq.online`.
- Markdown is the source of truth and lives in `src/content/articles/`.
- Do not add an API, database, production admin/CMS, runtime filesystem writes, SSH automation, analytics beacon, or secret storage without an explicit product decision.
- Tool forms run locally in the browser; generated output is never auto-executed or submitted.
- Public output must be readable with JavaScript disabled wherever the feature is content.

## Architecture map

- `src/pages/`: static routes and generated article/category/tag routes.
- `src/content.config.ts`: typed collection schema and draft/published metadata.
- `src/content/articles/`: Markdown articles.
- `src/components/tools/`: generator shell and shared tool logic.
- `src/lib/remark-safety.mjs`: rejects raw HTML and unsafe URL protocols in Markdown.
- `public/`: static assets, icons, manifest and robots fallback assets.
- `docs/`: product, content, security and operations guides.
- `infra/nginx/`: sample production Nginx config.

## Development commands

- `npm ci`: install locked dependencies.
- `npm run dev`: local authoring preview.
- `npm run validate:content`: structural validation for Markdown files.
- `npm run check`: Astro/type diagnostics.
- `npm run build`: validation + static build.
- `npm run preview`: inspect built site locally.

## Content rules

- Follow `docs/CONTENT_RULES.md` and copy `src/content/articles/_template.md`.
- Include OS/distro/version, preconditions, impact, verify, common failures, rollback and trusted references where relevant.
- Drafts must never enter public routes, search index, RSS or sitemap.
- Do not include live hostnames/IPs, real credentials, private key material or user data in examples.
- Command snippets must not include shell prompt prefixes in copyable code.
- Mark destructive or lockout-prone commands before the command block.

## Security rules

- Never render untrusted content with `innerHTML`.
- Raw HTML in Markdown stays disabled. Do not weaken `remarkSafety` without a documented sanitization strategy and security review.
- Validate all generator values; reject control characters/newlines in config fields; escape output per target format.
- Do not use `eval`, `Function`, shell execution, dynamic imports based on user input, or remote APIs for generator inputs.
- Keep dependencies minimal and lock them in `package-lock.json`.
- Do not add secrets to frontend code, content, CI logs or committed environment files.

## UI rules

- Maintain accessible labels, keyboard behavior, visible focus, reduced-motion support and screen-reader copy status.
- Test Vietnamese diacritics and narrow mobile layouts.
- Prefer native HTML and small scripts over hydrating an entire page.
- Copy should contain only the command/config, never prompt characters or explanatory output.

## Change process

1. Read relevant docs and existing components before changing architecture.
2. Keep tool templates pure and deterministic.
3. Update examples/docs when command behavior or deploy process changes.
4. Run `npm run validate:content`, `npm run check`, and `npm run build` for content/runtime-affecting changes.
5. Report remaining unverified platform/version assumptions clearly.
