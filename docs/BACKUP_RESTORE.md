# Backup and restore

## Source of truth

- Markdown, tools and config templates: Git repository and its remote.
- Production site: generated `dist/` output, reproducible from a commit.
- VPS-specific state: Nginx site config, Certbot account/certificates, DNS records and deploy/release directories.

## Backup

1. Confirm Git remote is reachable and changes are pushed.
2. Back up `/etc/nginx/sites-available/` plus enabled symlink list.
3. Back up `/etc/letsencrypt/` securely; private keys must remain private and permissions restrictive.
4. Keep at least one known-good site release.
5. Export DNS records/settings from the DNS provider if available.
6. For file archives, create and verify a SHA-256 sidecar checksum, then sync both files to storage outside the VPS.
7. Apply retention by listing candidates first; delete only after reviewing the exact paths and confirming the restore drill is current.

Do not commit TLS private keys, Certbot state, `.env`, SSH keys or server backups to this repository.

## Restore

1. Provision compatible VPS and restore DNS/firewall/SSH access.
2. Clone the known-good Git commit and run `npm ci && npm run build`.
3. Restore Nginx config, run `nginx -t`, and reload.
4. Restore Certbot state with correct ownership/permissions or reissue certificate after DNS/ports are ready.
5. Check homepage, article route, search index, sitemap, RSS, and TLS renewal dry-run.
6. Verify the archive checksum before extraction and restore into a new directory/release first. Promote it atomically only after the artifact checks pass.

## Recovery through Git

Use `git log -- src/content/articles` to find prior content. Revert the commit or restore a file from a known-good revision, rebuild, and deploy. Never repair production by editing only the generated `dist/` because the next build overwrites it.

## Restore drill

At least once, deploy a previous release to a staging host/path and verify key pages. A backup that has never been restored is unverified.
