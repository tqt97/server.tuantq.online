const DOMAIN_LABEL = '[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?';

export const shellQuote = (value) => `'${String(value).replaceAll("'", "'\\''")}'`;

export const isValidDomain = (value) => {
  const input = String(value).trim();
  return input.length <= 253 && input.split('.').every((label) => label.length <= 63 && new RegExp(`^${DOMAIN_LABEL}$`).test(label));
};

export const isValidEmail = (value) => /^[A-Za-z0-9.!_+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(String(value).trim());
export const isValidPort = (value) => /^\d+$/.test(String(value)) && Number(value) >= 1 && Number(value) <= 65535;
export const isValidIPv4 = (value) => String(value).split('.').length === 4 && String(value).split('.').every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
export const isSafeToken = (value) => !/[\r\n\0]/.test(String(value));
export const normalizeDomain = (value) => String(value).trim().replace(/^www\./i, '');

export function generateNginxProxy({ domain = 'app.example.com', upstream = '127.0.0.1', port = '3000', bodySize = '5m', websocket = false, ipv6 = false } = {}) {
  return `server {
    listen 80;
${ipv6 ? '    listen [::]:80;\n' : ''}    server_name ${domain};

    client_max_body_size ${bodySize};

    location / {
        proxy_pass http://${upstream}:${port};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
${websocket ? '        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection "upgrade";\n' : ''}    }
}
`;
}

export function generateNginxStatic({ domain = 'app.example.com', root = '/var/www/app/dist', ipv6 = false, assetCache = true, blockHidden = true } = {}) {
  const cache = assetCache ? `
    location ~* \.(?:css|js|svg|png|jpg|jpeg|webp|woff2)$ {
        expires 7d;
        add_header Cache-Control "public, max-age=604800";
        try_files $uri =404;
    }
` : '';
  const hidden = blockHidden ? `
    location ~ /\.(?!well-known) {
        deny all;
    }
` : '';
  return `server {
    listen 80;
${ipv6 ? '    listen [::]:80;\n' : ''}    server_name ${domain};

    root ${root};
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }
${cache}${hidden}}
`;
}

export function generateApache({ domain = 'app.example.com', mode = 'proxy', host = '127.0.0.1', port = '3000', root = '/var/www/app/dist', ipv6 = false, assetCache = true, blockHidden = true } = {}) {
  const listenerNote = ipv6 ? '# Ensure Listen [::]:80 exists once in /etc/apache2/ports.conf before enabling IPv6.\n' : '';
  if (mode === 'proxy') {
    return `${listenerNote}<VirtualHost *:80>
    ServerName ${domain}
    ProxyPreserveHost On
    ProxyPass / http://${host}:${port}/
    ProxyPassReverse / http://${host}:${port}/
    ErrorLog \${APACHE_LOG_DIR}/${domain}.error.log
    CustomLog \${APACHE_LOG_DIR}/${domain}.access.log combined
</VirtualHost>`;
  }
  const cache = assetCache ? `
    <FilesMatch "\\.(css|js|svg|png|jpg|jpeg|webp|woff2)$">
        Header set Cache-Control "public, max-age=604800"
    </FilesMatch>` : '';
  const hidden = blockHidden ? `
    <DirectoryMatch "^/.*/\\.(?!well-known(?:/|$))">
        Require all denied
    </DirectoryMatch>` : '';
  return `${listenerNote}<VirtualHost *:80>
    ServerName ${domain}
    DocumentRoot ${root}
    <Directory ${root}>
        Require all granted
        AllowOverride None
        Options -Indexes +FollowSymLinks
    </Directory>${cache}${hidden}
</VirtualHost>`;
}

export function generateCertbot({ domain = 'app.example.com', email = 'admin@example.com', webServer = 'nginx', includeWww = false, redirect = false } = {}) {
  const baseDomain = normalizeDomain(domain);
  const domains = `-d ${shellQuote(baseDomain)}${includeWww ? ` -d ${shellQuote(`www.${baseDomain}`)}` : ''}`;
  return `# Certbot tự cấu hình ${webServer} sau khi kiểm tra site HTTP
sudo certbot --${webServer} ${domains} --email ${shellQuote(email)}${redirect ? ' --redirect' : ''}

# Xem chứng chỉ
sudo certbot certificates

# Test gia hạn tự động
sudo certbot renew --dry-run

# Verify HTTPS
curl -I https://${baseDomain}`;
}

export function generateFindCommand({ path = '/var/www', mode = 'filename', pattern = '*.log', type = '', ignore = true } = {}) {
  const root = shellQuote(path);
  const prune = ignore ? ` \\( -name .git -o -name node_modules -o -name vendor \\) -prune -o` : '';
  if (mode === 'content') return `rg -n --hidden ${ignore ? '-g "!.git/**" -g "!node_modules/**" -g "!vendor/**" ' : ''}-- ${shellQuote(pattern || 'PATTERN')} ${root}`;
  return `find ${root}${prune} ${type ? `-type ${type} ` : ''}-iname ${shellQuote(pattern || '*')} -print`;
}

const yamlQuote = (value) => JSON.stringify(String(value));

export function generateSystemd({ service = 'my-app', description = 'My application', user = 'www-data', workingDir = '/var/www/app', execStart = '/usr/bin/node server.js', restart = 'on-failure', port = '' } = {}) {
  return `[Unit]
Description=${description}
After=network.target

[Service]
Type=simple
User=${user}
WorkingDirectory=${workingDir}
ExecStart=${execStart}${port ? `\nEnvironment=PORT=${port}` : ''}
Restart=${restart}
RestartSec=5

[Install]
WantedBy=multi-user.target

# Lưu thành /etc/systemd/system/${service}.service
# Sau đó:
sudo systemd-analyze verify /etc/systemd/system/${service}.service
sudo systemctl daemon-reload
sudo systemctl enable ${service}
sudo systemctl start ${service}
sudo systemctl status ${service} --no-pager`;
}

export function generateUfw({ sshPort = '22', allowHttp = true, allowHttps = true, customPorts = '' } = {}) {
  const ports = [`sudo ufw allow ${sshPort}/tcp`];
  if (allowHttp) ports.push('sudo ufw allow 80/tcp');
  if (allowHttps) ports.push('sudo ufw allow 443/tcp');
  customPorts.split(',').map((item) => item.trim()).filter(Boolean).forEach((port) => ports.push(`sudo ufw allow ${port}/tcp`));
  return `# Kiểm tra SSH port trước khi bật firewall
sudo ufw status verbose

${ports.join('\n')}
sudo ufw default deny incoming
sudo ufw default allow outgoing
# Xác nhận SSH từ một phiên thứ hai trước khi bật firewall
sudo ufw enable
sudo ufw status numbered`;
}

export function generateConfigCheck({ server = 'nginx', domain = 'app.example.com', url = '' } = {}) {
  const target = url || `http://${domain}`;
  if (server === 'apache') return `sudo apachectl configtest
sudo apachectl -S
curl -I ${shellQuote(target)}
curl -fsS ${shellQuote(`${target}/robots.txt`)} -o /dev/null -w '%{http_code}\n'`;
  return `sudo nginx -t
sudo nginx -T | less
curl -I ${shellQuote(target)}
curl -fsS ${shellQuote(`${target}/robots.txt`)} -o /dev/null -w '%{http_code}\n'`;
}

export function generateLogTriage({ service = 'nginx', since = '30 minutes ago', pattern = '' } = {}) {
  const journal = `sudo journalctl -u ${shellQuote(service)} --since ${shellQuote(since)} --no-pager`;
  const logPath = service === 'apache2' || service === 'apache' ? '/var/log/apache2/error.log' : service === 'nginx' ? '/var/log/nginx/error.log' : '';
  const fileLog = logPath ? `sudo tail -n 100 ${shellQuote(logPath)}${pattern ? ` | grep -i -- ${shellQuote(pattern)}` : ''}` : '';
  return [journal, fileLog, `sudo systemctl status ${shellQuote(service)} --no-pager`].filter(Boolean).join('\n');
}

export function generateBackup({ mode = 'backup', source = '/var/www/app', archive = '/var/backups/app.tar.gz', restoreDir = '/var/www/app-restored' } = {}) {
  if (mode === 'restore') return `# Kiểm tra archive trước khi giải nén
tar -tzf ${shellQuote(archive)} | less
sudo mkdir -p ${shellQuote(restoreDir)}
sudo tar -xzf ${shellQuote(archive)} -C ${shellQuote(restoreDir)} --no-same-owner --no-same-permissions --keep-old-files
sudo find ${shellQuote(restoreDir)} -maxdepth 2 -type f | head`;
  const cleanSource = source.replace(/\/$/, '');
  const parent = cleanSource.split('/').slice(0, -1).join('/') || '/';
  const name = cleanSource.split('/').pop() || 'app';
  return `# Kiểm tra dung lượng và đường dẫn trước khi backup
du -sh ${shellQuote(source)}
sudo tar -czf ${shellQuote(archive)} -C ${shellQuote(parent)} ${shellQuote(name)}
tar -tzf ${shellQuote(archive)} | head`;
}

export function generateCompose({ service = 'app', image = 'nginx:alpine', hostPort = '18080', containerPort = '80', volumeType = 'host', volume = './data', mount = '/usr/share/nginx/html', readonly = true, envFile = '', network = '', restart = 'unless-stopped', dependsOn = '', healthMode = 'none', healthPath = '/health', healthCommand = '' } = {}) {
  const lines = ['services:', `  ${service}:`, `    image: ${yamlQuote(image)}`, `    restart: ${restart}`, '    ports:', `      - ${yamlQuote(`127.0.0.1:${hostPort}:${containerPort}`)}`, '    volumes:', `      - ${yamlQuote(`${volume}:${mount}${readonly ? ':ro' : ''}`)}`];
  if (envFile) lines.push('    env_file:', `      - ${yamlQuote(envFile)}`);
  if (network) lines.push('    networks:', `      - ${network}`);
  const dependencies = dependsOn.split(',').map((item) => item.trim()).filter(Boolean);
  if (dependencies.length) lines.push(`    # Uncomment after defining these services in this file: ${dependencies.join(', ')}`, '    # depends_on:', ...dependencies.map((item) => `    #   - ${item}`));
  if (healthMode === 'http') lines.push('    healthcheck:', `      test: ["CMD-SHELL", "wget -qO- http://127.0.0.1:${containerPort}${healthPath} || exit 1"]`, '      interval: 30s', '      timeout: 5s', '      retries: 3');
  if (healthMode === 'command' && healthCommand) lines.push('    healthcheck:', `      test: ["CMD-SHELL", ${yamlQuote(`${healthCommand} || exit 1`)}]`, '      interval: 30s', '      timeout: 5s', '      retries: 3');
  if (network) lines.push('', 'networks:', `  ${network}:`, '    driver: bridge');
  if (volumeType === 'named') lines.push('', 'volumes:', `  ${volume}:`);
  return `${lines.join('\n')}\n`;
}
