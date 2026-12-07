import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateApache,
  generateBackup,
  generateCertbot,
  generateCompose,
  generateConfigCheck,
  generateFindCommand,
  generateLogTriage,
  generateNginxStatic,
  generateSystemd,
  generateUfw,
  isValidIPv4,
  isValidEmail,
  shellQuote,
} from '../src/lib/tool-generators.mjs';

test('shellQuote keeps command substitutions inside one argument', () => {
  assert.equal(shellQuote("$(touch /tmp/pwn)'"), "'$(touch /tmp/pwn)'\\'''" );
});

test('certbot normalizes www and does not redirect by default', () => {
  const output = generateCertbot({ domain: 'www.example.com', email: 'admin@example.com', includeWww: true });
  assert.match(output, /-d 'example\.com' -d 'www\.example\.com'/);
  assert.match(output, /--email 'admin@example\.com'/);
  assert.doesNotMatch(output, /--redirect/);
  assert.equal(isValidEmail('$(touch /tmp/pwn)@example.com'), false);
});

test('IPv4 validation rejects impossible octets', () => {
  assert.equal(isValidIPv4('127.0.0.1'), true);
  assert.equal(isValidIPv4('999.0.0.1'), false);
});

test('find filename mode prunes ignored directories', () => {
  const output = generateFindCommand({ path: '/var/www', pattern: '*.log', ignore: true });
  assert.match(output, /-name node_modules/);
  assert.match(output, /-prune -o/);
  assert.match(output, /-iname '\*\.log'/);
});

test('static server profiles include optional production protections', () => {
  const nginx = generateNginxStatic({ domain: 'example.com', root: '/var/www/example/dist', ipv6: true, assetCache: true, blockHidden: true });
  assert.match(nginx, /listen \[::\]:80/);
  assert.match(nginx, /Cache-Control/);
  assert.match(nginx, /well-known/);
  const apache = generateApache({ mode: 'static', assetCache: true, blockHidden: true });
  assert.match(apache, /DirectoryMatch/);
  assert.match(apache, /well-known/);
  assert.match(apache, /Require all denied/);
  assert.doesNotMatch(apache, /<VirtualHost \*:80>\n\s+Listen/);
});

test('compose output supports named volume, env, network, dependency and HTTP healthcheck', () => {
  const output = generateCompose({ volumeType: 'named', volume: 'app_data', mount: '/data', envFile: '.env', network: 'edge', dependsOn: 'db, redis', healthMode: 'http' });
  assert.match(output, /app_data:\/data:ro/);
  assert.match(output, /env_file:/);
  assert.match(output, /# depends_on:/);
  assert.match(output, /healthcheck:/);
  assert.match(output, /networks:/);
});

test('operations generators remain copyable and scoped', () => {
  assert.match(generateSystemd({ service: 'web', port: '3000' }), /systemd-analyze verify/);
  assert.match(generateUfw({ sshPort: '2222', customPorts: '8080' }), /ufw allow 2222\/tcp/);
  assert.doesNotMatch(generateUfw(), /--force enable/);
  assert.match(generateConfigCheck({ server: 'apache', domain: 'example.com' }), /apachectl configtest/);
  assert.match(generateConfigCheck({ domain: 'example.com' }), /curl -I 'http:\/\/example\.com'/);
  assert.match(generateLogTriage({ service: 'nginx', pattern: 'upstream' }), /grep -i/);
  assert.doesNotMatch(generateLogTriage({ service: 'php8.3-fpm' }), /nginx\/error\.log/);
  assert.match(generateBackup({ mode: 'restore', archive: '/tmp/app.tar.gz' }), /--keep-old-files/);
});
