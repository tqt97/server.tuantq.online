# Content rules

## Template and metadata

Copy `src/content/articles/_template.md`. Required fields: title, description, category, tags, status. Add `publishedAt`, `updatedAt`, `distro`, `readingTime`, `featured`, `order` as appropriate.

- Slugs come from the Markdown path/name; use lowercase ASCII and hyphens.
- Draft is the default for work in progress; only reviewed content becomes `published`.
- Set dates in ISO format; UI renders `vi-VN`, timezone `Asia/Ho_Chi_Minh`.
- Tags should be lowercase and stable; avoid near-duplicate labels.

## Article structure

1. Goal/result.
2. Scope and tested distro/version.
3. Preconditions and required permissions.
4. Explanation and commands in small steps.
5. Expected output and verification.
6. Troubleshooting by symptom.
7. Rollback/recovery.
8. Security notes, trade-offs and references.

## Command safety

- No `$`/`#` prompts in copyable command blocks.
- Explain every placeholder and use obvious examples (`example.com`, `/var/www/example`).
- Place warning before destructive, firewall, user, permission or networking command.
- Never recommend broad prune/reset/delete without describing exact data impact.
- Prefer idempotent or inspect-first commands.
- Show `nginx -t`/`apachectl configtest` before reload.
- Verify package binary/version after installation.
- Mark GNU/Linux vs BSD/macOS differences explicitly.

## Sources and freshness

Prefer official distro/project docs. Include source links next to version-dependent behavior and note tested date/version. Review high-impact installation and security articles at least when upstream support/version changes.

## Markdown safety

Raw HTML is rejected. Links/images may use relative, HTTP(S), mailto, tel where relevant; script/data schemes are forbidden. Do not add MDX expressions that execute code in content.
