# Roadmap

## v0.1 — Foundation (current)

- Reader shell, seven Vietnamese sample guides and initial tool generators.
- Static search, SEO plumbing, security guardrails and operational docs.

## v0.2 — Reader polish

- Improve search ranking/highlighting and command catalog filters.
- Add pagination or chunked index if content grows.
- Redirect map, richer related article selection and image workflow.

## v0.3 — Generator hardening

- Separate pure formatters from UI and add fixture coverage.
- Add PHP-FPM Nginx config, Apache PHP-FPM, UFW guardrails, Systemd unit builder.
- Improve shell quoting per shell/OS and explain GNU/BSD differences.

## v0.4 — Delivery

- GitHub Actions for validate/build and optional artifact deploy.
- Atomic release promotion and rollback script.
- Security headers/CSP tested against all features.

## Later

- Offline/PWA support if analytics/user feedback shows value.
- More distro coverage after each guide has been verified.
- Optional community contributions through PRs; no CMS/backend planned.

## Backlog / evidence rule

Prioritize items from repeated operational friction. Every proposed command or template should have a tested environment, expected output and maintenance owner/date.
