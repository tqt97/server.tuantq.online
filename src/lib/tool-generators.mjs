const DOMAIN_LABEL = '[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?';

export const shellQuote = (value) => `'${String(value).replaceAll("'", "'\\''")}'`;

export const isValidDomain = (value) => {
  const input = String(value).trim();
  return input.length > 0 && input.length <= 253 && input.split('.').every((label) => label.length <= 63 && new RegExp(`^${DOMAIN_LABEL}$`).test(label));
};

export const isValidEmail = (value) => /^[A-Za-z0-9.!_+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(String(value).trim());
export const isValidPort = (value) => /^\d+$/.test(String(value)) && Number(value) >= 1 && Number(value) <= 65535;
export const isValidIPv4 = (value) => String(value).split('.').length === 4 && String(value).split('.').every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
export const isSafeToken = (value) => !/[\u0000-\u001F\u007F]/.test(String(value));
export const normalizeDomain = (value) => String(value).trim().replace(/^www\./i, '');

const assertSafe = (value, name) => {
  if (!isSafeToken(value)) throw new Error(`${name} chứa ký tự điều khiển không hợp lệ.`);
  return String(value).trim();
};
const assertDomain = (value, name = 'domain') => {
  const input = assertSafe(value, name);
  if (!isValidDomain(input)) throw new Error(`${name} không hợp lệ.`);
  return input;
};
const assertHost = (value, name = 'host') => {
  const input = assertSafe(value, name);
  if (!isValidDomain(input) && !isValidIPv4(input)) throw new Error(`${name} không hợp lệ.`);
  return input;
};
const assertPort = (value, name = 'port') => {
  const input = assertSafe(value, name);
  if (!isValidPort(input)) throw new Error(`${name} không hợp lệ.`);
  return input;
};
const assertAbsolutePath = (value, name) => {
  const input = assertSafe(value, name);
  if (!input.startsWith('/') || input.includes('..')) throw new Error(`${name} phải là absolute path và không chứa ..`);
  return input;
};
const assertEnum = (value, allowed, name) => {
  const input = assertSafe(value, name);
  if (!allowed.includes(input)) throw new Error(`${name} không hợp lệ.`);
  return input;
};

export function generateNginxProxy({ domain = 'app.example.com', upstream = '127.0.0.1', port = '3000', bodySize = '5m', websocket = false, ipv6 = false } = {}) {
  domain = assertDomain(domain);
  upstream = assertHost(upstream, 'upstream');
  port = assertPort(port);
  bodySize = assertSafe(bodySize, 'bodySize');
  if (!/^\d+[kKmMgG]?$/.test(bodySize)) throw new Error('bodySize không hợp lệ.');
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
  domain = assertDomain(domain);
  root = assertAbsolutePath(root, 'root');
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

export function generateNginxPhpFpm({ domain = 'app.example.com', root = '/var/www/app', phpSocket = '/run/php/php8.3-fpm.sock', ipv6 = false } = {}) {
  domain = assertDomain(domain);
  root = assertAbsolutePath(root, 'root');
  phpSocket = assertAbsolutePath(phpSocket, 'phpSocket');
  return `server {
    listen 80;
${ipv6 ? '    listen [::]:80;\n' : ''}    server_name ${domain};

    root ${root};
    index index.php index.html;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        try_files $uri =404;
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
        fastcgi_param DOCUMENT_ROOT $document_root;
        fastcgi_pass unix:${phpSocket};
    }

    location ~ /\\. {
        deny all;
    }
}
`;
}

export function generateApache({ domain = 'app.example.com', mode = 'proxy', host = '127.0.0.1', port = '3000', root = '/var/www/app/dist', phpSocket = '/run/php/php8.3-fpm.sock', ipv6 = false, assetCache = true, blockHidden = true } = {}) {
  domain = assertDomain(domain);
  mode = assertEnum(mode, ['proxy', 'static', 'php-fpm'], 'mode');
  root = assertAbsolutePath(root, 'root');
  const listenerNote = ipv6 ? '# Ensure Listen [::]:80 exists once in /etc/apache2/ports.conf before enabling IPv6.\n' : '';
  if (mode === 'proxy') {
    host = assertHost(host, 'host');
    port = assertPort(port);
    return `${listenerNote}<VirtualHost *:80>
    ServerName ${domain}
    ProxyPreserveHost On
    ProxyPass / http://${host}:${port}/
    ProxyPassReverse / http://${host}:${port}/
    ErrorLog \${APACHE_LOG_DIR}/${domain}.error.log
    CustomLog \${APACHE_LOG_DIR}/${domain}.access.log combined
</VirtualHost>`;
  }
  if (mode === 'php-fpm') {
    phpSocket = assertAbsolutePath(phpSocket, 'phpSocket');
    return `${listenerNote}<VirtualHost *:80>
    ServerName ${domain}
    DocumentRoot ${root}
    <Directory ${root}>
        Require all granted
        AllowOverride None
        Options -Indexes +FollowSymLinks
    </Directory>
    <FilesMatch "\\.php$">
        SetHandler "proxy:unix:${phpSocket}|fcgi://localhost/"
    </FilesMatch>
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
  domain = assertDomain(domain);
  email = assertSafe(email, 'email');
  webServer = assertEnum(webServer, ['nginx', 'apache'], 'webServer');
  if (!isValidEmail(email)) throw new Error('email không hợp lệ.');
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
  path = assertSafe(path, 'path');
  pattern = assertSafe(pattern, 'pattern');
  mode = assertEnum(mode, ['filename', 'content'], 'mode');
  if (!path.trim() || !pattern.trim()) throw new Error('path và pattern không được rỗng.');
  if (type && !['f', 'd'].includes(type)) throw new Error('type không hợp lệ.');
  const root = shellQuote(path);
  const prune = ignore ? ` \\( -name .git -o -name node_modules -o -name vendor \\) -prune -o` : '';
  if (mode === 'content') return `rg -n --hidden ${ignore ? '-g "!.git/**" -g "!node_modules/**" -g "!vendor/**" ' : ''}-- ${shellQuote(pattern || 'PATTERN')} ${root}`;
  return `find ${root}${prune} ${type ? `-type ${type} ` : ''}-iname ${shellQuote(pattern || '*')} -print`;
}

const yamlQuote = (value) => JSON.stringify(String(value));

export function generateSystemd({ service = 'my-app', description = 'My application', user = 'www-data', workingDir = '/var/www/app', execStart = '/usr/bin/node server.js', restart = 'on-failure', port = '' } = {}) {
  service = assertSafe(service, 'service');
  description = assertSafe(description, 'description');
  user = assertSafe(user, 'user');
  workingDir = assertAbsolutePath(workingDir, 'workingDir');
  execStart = assertSafe(execStart, 'execStart');
  restart = assertEnum(restart, ['on-failure', 'always', 'no'], 'restart');
  if (!/^[a-z0-9][a-z0-9-]*$/.test(service) || !/^[-a-z_][a-z0-9_-]*$/.test(user) || !execStart.startsWith('/')) throw new Error('systemd identifier hoặc ExecStart không hợp lệ.');
  if (port) port = assertPort(port);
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
  sshPort = assertPort(sshPort, 'sshPort');
  customPorts = assertSafe(customPorts, 'customPorts');
  const ports = [`sudo ufw allow ${sshPort}/tcp`];
  if (allowHttp) ports.push('sudo ufw allow 80/tcp');
  if (allowHttps) ports.push('sudo ufw allow 443/tcp');
  customPorts.split(',').map((item) => item.trim()).filter(Boolean).forEach((port) => ports.push(`sudo ufw allow ${assertPort(port, 'customPort')}/tcp`));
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
  server = assertEnum(server, ['nginx', 'apache'], 'server');
  domain = assertDomain(domain);
  url = assertSafe(url, 'url');
  if (url && !/^https?:\/\//i.test(url)) throw new Error('url phải bắt đầu bằng http:// hoặc https://.');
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
  service = assertSafe(service, 'service');
  since = assertSafe(since, 'since');
  pattern = assertSafe(pattern, 'pattern');
  if (!service.trim() || !since.trim()) throw new Error('service và since không được rỗng.');
  const journal = `sudo journalctl -u ${shellQuote(service)} --since ${shellQuote(since)} --no-pager`;
  const logPath = service === 'apache2' || service === 'apache' ? '/var/log/apache2/error.log' : service === 'nginx' ? '/var/log/nginx/error.log' : '';
  const fileLog = logPath ? `sudo tail -n 100 ${shellQuote(logPath)}${pattern ? ` | grep -i -- ${shellQuote(pattern)}` : ''}` : '';
  return [journal, fileLog, `sudo systemctl status ${shellQuote(service)} --no-pager`].filter(Boolean).join('\n');
}

export function generateBackup({ mode = 'backup', source = '/var/www/app', archive = '/var/backups/app.tar.gz', restoreDir = '/var/www/app-restored', retentionDays = '30', remote = '' } = {}) {
  mode = assertEnum(mode, ['backup', 'restore'], 'mode');
  source = assertAbsolutePath(source, 'source');
  archive = assertAbsolutePath(archive, 'archive');
  restoreDir = assertAbsolutePath(restoreDir, 'restoreDir');
  retentionDays = assertSafe(retentionDays, 'retentionDays');
  if (!/^\d+$/.test(retentionDays) || Number(retentionDays) < 1 || Number(retentionDays) > 3650) throw new Error('retentionDays phải từ 1 đến 3650.');
  remote = assertSafe(remote, 'remote');
  if (remote.includes('..')) throw new Error('remote không được chứa ..');
  if ([source, archive, restoreDir].includes('/') || source === restoreDir || archive === source || archive === restoreDir) throw new Error('source, archive và restoreDir phải là các path khác nhau, không được là /.');
  if (archive.startsWith(`${source}/`)) throw new Error('archive không được nằm bên trong source.');
  const checksum = `${archive}.sha256`;
  if (mode === 'restore') return `# Kiểm tra archive trước khi giải nén
tar -tzf ${shellQuote(archive)} | less
if [ -f ${shellQuote(checksum)} ]; then sha256sum -c ${shellQuote(checksum)}; fi
sudo mkdir -p ${shellQuote(restoreDir)}
sudo tar -xzf ${shellQuote(archive)} -C ${shellQuote(restoreDir)} --no-same-owner --no-same-permissions --keep-old-files
sudo find ${shellQuote(restoreDir)} -maxdepth 2 -type f | head`;
  const cleanSource = source.replace(/\/$/, '');
  const parent = cleanSource.split('/').slice(0, -1).join('/') || '/';
  const name = cleanSource.split('/').pop() || 'app';
  return `# Kiểm tra dung lượng và đường dẫn trước khi backup
du -sh ${shellQuote(source)}
sudo tar -czf ${shellQuote(archive)} -C ${shellQuote(parent)} ${shellQuote(name)}
sha256sum ${shellQuote(archive)} | sudo tee ${shellQuote(checksum)} >/dev/null
tar -tzf ${shellQuote(archive)} | head

# Chỉ liệt kê bản backup quá hạn; review danh sách trước khi xoá
find ${shellQuote(parent)} -maxdepth 1 -type f -name ${shellQuote(`${name}*.tar.gz`)} -mtime +${retentionDays} -print${remote ? `

# Đồng bộ archive và checksum tới storage ngoài VPS
rsync -a --protect-args ${shellQuote(archive)} ${shellQuote(checksum)} ${shellQuote(remote)}` : ''}`;
}

export function generateCompose({ service = 'app', image = 'nginx:alpine', hostPort = '18080', containerPort = '80', volumeType = 'host', volume = './data', mount = '/usr/share/nginx/html', readonly = true, envFile = '', network = '', restart = 'unless-stopped', dependsOn = '', healthMode = 'none', healthPath = '/health', healthCommand = '' } = {}) {
  service = assertSafe(service, 'service');
  image = assertSafe(image, 'image');
  hostPort = assertPort(hostPort, 'hostPort');
  containerPort = assertPort(containerPort, 'containerPort');
  volumeType = assertEnum(volumeType, ['host', 'named'], 'volumeType');
  volume = assertSafe(volume, 'volume');
  mount = assertAbsolutePath(mount, 'mount');
  envFile = assertSafe(envFile, 'envFile');
  network = assertSafe(network, 'network');
  dependsOn = assertSafe(dependsOn, 'dependsOn');
  healthPath = assertSafe(healthPath, 'healthPath');
  healthCommand = assertSafe(healthCommand, 'healthCommand');
  restart = assertEnum(restart, ['unless-stopped', 'always', 'on-failure', 'no'], 'restart');
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(service) || !/^[A-Za-z0-9][A-Za-z0-9._/:@-]*$/.test(image)) throw new Error('Compose service hoặc image không hợp lệ.');
  if (volumeType === 'named' && !/^[a-z0-9][a-z0-9_-]*$/.test(volume)) throw new Error('named volume không hợp lệ.');
  if (volumeType === 'host' && (!(volume.startsWith('./') || volume.startsWith('/')) || volume.includes('..'))) throw new Error('host volume không hợp lệ.');
  if (envFile && (!/^(?:\.\/)?[A-Za-z0-9._/-]+$/.test(envFile) || envFile.includes('..'))) throw new Error('envFile không hợp lệ.');
  if (network && !/^[a-z0-9][a-z0-9_-]*$/.test(network)) throw new Error('network không hợp lệ.');
  if (healthMode !== 'none') healthMode = assertEnum(healthMode, ['http', 'command'], 'healthMode');
  if (healthMode === 'http' && !/^\/[A-Za-z0-9._~/-]*$/.test(healthPath)) throw new Error('healthPath không hợp lệ.');
  if (healthMode === 'command' && !healthCommand.trim()) throw new Error('healthCommand không được rỗng.');
  const dependencies = dependsOn.split(',').map((item) => item.trim()).filter(Boolean);
  if (dependencies.some((item) => !/^[a-z0-9][a-z0-9_-]*$/.test(item)) || dependencies.includes(service)) throw new Error('depends_on service name không hợp lệ.');
  const lines = ['services:', `  ${service}:`, `    image: ${yamlQuote(image)}`, `    restart: ${restart}`, '    ports:', `      - ${yamlQuote(`127.0.0.1:${hostPort}:${containerPort}`)}`, '    volumes:', `      - ${yamlQuote(`${volume}:${mount}${readonly ? ':ro' : ''}`)}`];
  if (envFile) lines.push('    env_file:', `      - ${yamlQuote(envFile)}`);
  if (network) lines.push('    networks:', `      - ${network}`);
  if (dependencies.length) lines.push('    depends_on:', ...dependencies.map((item) => `      - ${item}`));
  if (healthMode === 'http') lines.push('    healthcheck:', `      test: ["CMD-SHELL", "wget -qO- http://127.0.0.1:${containerPort}${healthPath} || exit 1"]`, '      interval: 30s', '      timeout: 5s', '      retries: 3');
  if (healthMode === 'command' && healthCommand) lines.push('    healthcheck:', `      test: ["CMD-SHELL", ${yamlQuote(`${healthCommand} || exit 1`)}]`, '      interval: 30s', '      timeout: 5s', '      retries: 3');
  if (network) lines.push('', 'networks:', `  ${network}:`, '    driver: bridge');
  if (volumeType === 'named') lines.push('', 'volumes:', `  ${volume}:`);
  return `${lines.join('\n')}\n`;
}
