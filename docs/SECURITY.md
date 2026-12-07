# Security model

## Threat model

The production site is static, but committed Markdown and generator inputs can still create client-side XSS or unsafe copy/paste output. Build tooling and dependencies also form part of the supply chain.

## Markdown

- Raw HTML is rejected by `remarkSafety` during build.
- Unsafe URL protocols are rejected in Markdown links/images.
- Do not render untrusted strings with `innerHTML`; use text nodes.
- Code samples render as text, not executable scripts.
- Review dependency additions and lockfile diffs.

## Generators

- Validate hostnames, ports, paths and identifiers against a target-specific schema.
- Reject CR/LF, NUL and control characters where they could insert config lines.
- Encode/quote values for Nginx, Apache, YAML or shell separately; generic escaping is not sufficient.
- Do not call shell or evaluate generated strings.
- Keep inputs local; do not add remote logging or analytics without explicit privacy review.
- Remind users that generated configuration requires local review and server-side validation.

## VPS

- Serve only `dist/`; do not expose `.git`, source `.env`, backups or logs.
- Use HTTPS and security headers; keep SSH/firewall rules documented.
- Use unprivileged deployment user where practical and restrict write permissions to release/current directories.
- Never place secrets in frontend environment variables, static files, search index or CI artifacts.

## Reporting

Report a security concern privately to the repository owner before public disclosure. Do not include real host credentials or personal data in issues.
