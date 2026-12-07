# Deploy to VPS with Nginx and HTTPS

This runbook targets Ubuntu 24.04/Debian 12 with Nginx installed on the host. Replace the domain/repo paths with your deployment values. The site is static; Node is needed to build, not to serve requests.

## 1. DNS and firewall

Create an A record for `server.tuantq.online` pointing to the VPS IPv4. Add AAAA only when IPv6 is configured. Allow inbound TCP 80/443 and preserve the actual SSH port.

```bash
dig +short server.tuantq.online
sudo ufw status verbose
```

## 2. Install build tools and clone

Install a supported Node.js LTS version (Node 22.12+ at project baseline), Git and Nginx using official sources for your distro. Then:

```bash
sudo mkdir -p /var/www/server.tuantq.online
sudo chown "$USER":"$USER" /var/www/server.tuantq.online
git clone https://github.com/tqt97/server.tuantq.online.git /var/www/server.tuantq.online
cd /var/www/server.tuantq.online
npm ci
npm run validate:content
npm run build
```

The result should be `/var/www/server.tuantq.online/dist/`.

## 3. Nginx site file

Create `/etc/nginx/sites-available/server.tuantq.online`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name server.tuantq.online;

    root /var/www/server.tuantq.online/dist;
    index index.html;

    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;

    location / {
        try_files $uri $uri/ =404;
    }

    location ~* \.(?:css|js|svg|png|jpg|jpeg|webp|woff2)$ {
        expires 7d;
        add_header Cache-Control "public, max-age=604800";
        try_files $uri =404;
    }

    location ~ /\.(?!well-known) {
        deny all;
    }
}
```

Enable and validate:

```bash
sudo ln -s /etc/nginx/sites-available/server.tuantq.online /etc/nginx/sites-enabled/server.tuantq.online
sudo nginx -t
sudo systemctl reload nginx
curl -I http://server.tuantq.online
```

If the symlink exists already, do not recreate it. `try_files` returns a real 404; it does not rewrite every missing URL to an SPA shell because each route is pre-rendered.

## 4. Certbot TLS

Install Certbot using the official instructions for your distro and Nginx plugin. With DNS correct and port 80 reachable:

```bash
sudo certbot --nginx -d server.tuantq.online
```

Review the changed server block, then:

```bash
sudo nginx -t
sudo systemctl reload nginx
curl -I https://server.tuantq.online
sudo certbot renew --dry-run
```

## 5. Update after Git push

For a simple manual deployment:

```bash
cd /var/www/server.tuantq.online
git pull --ff-only
npm ci
npm run validate:content
npm run build
sudo nginx -t
```

Astro writes the new static output under `dist/`. To avoid serving a partially replaced build during deployments, use the release/symlink approach below once the site is public.

## 6. Atomic deploy and rollback (recommended)

Keep source checkout/build staging separate from Nginx's active root. Build each release into `/var/www/releases/server-playbook/<timestamp>/dist`, verify the artifact, then atomically repoint a `current` symlink. Nginx root should point to `/var/www/server-playbook/current`.

```bash
# Example outline; set release path explicitly and avoid running as root.
RELEASE="/var/www/releases/server-playbook/20261207-120000"
mkdir -p "$RELEASE"
# checkout source into a staging worktree, run npm ci, validate content and build
# copy dist into "$RELEASE/dist"; stop if any required artifact is missing
test -s "$RELEASE/dist/index.html"
test -s "$RELEASE/dist/robots.txt"
test -s "$RELEASE/dist/sitemap-index.xml"
test -s "$RELEASE/dist/search-index.json"
ln -sfn "$RELEASE/dist" /var/www/server-playbook/current.next
mv -Tf /var/www/server-playbook/current.next /var/www/server-playbook/current
test -L /var/www/server-playbook/current
test -s /var/www/server-playbook/current/index.html
sudo nginx -t && sudo systemctl reload nginx
curl -fsSI https://server.tuantq.online/ | head
```

Keep a few prior release directories and record the active target before promotion:

```bash
readlink -f /var/www/server-playbook/current
ls -1dt /var/www/releases/server-playbook/*/dist | head
```

Rollback by repointing `current` to a known-good previous release. Verify the target before reload; if `nginx -t` fails, do not reload:

```bash
ln -sfn /var/www/releases/server-playbook/<known-good>/dist /var/www/server-playbook/current.next
test -s /var/www/server-playbook/current.next/index.html
mv -Tf /var/www/server-playbook/current.next /var/www/server-playbook/current
sudo nginx -t && sudo systemctl reload nginx
curl -fsSI https://server.tuantq.online/
```

## 7. Logs and checks

```bash
sudo tail -f /var/log/nginx/access.log /var/log/nginx/error.log
curl -I https://server.tuantq.online/robots.txt
curl -I https://server.tuantq.online/sitemap-index.xml
curl -I https://server.tuantq.online/rss.xml
```

If the actual repo owner/name differs, update clone URLs and footer links before deployment.
