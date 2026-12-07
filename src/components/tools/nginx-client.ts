import { generateNginxPhpFpm, generateNginxProxy, generateNginxStatic, isValidDomain, isValidIPv4, isValidPort, isSafeToken } from '@/lib/tool-generators.mjs';

const form = document.querySelector<HTMLElement>('[data-generator]');
if (form) {
  const output = form.querySelector<HTMLElement>('[data-output]');
  const error = form.querySelector<HTMLElement>('[data-error]');
  const feedback = form.querySelector<HTMLElement>('[data-feedback]');
  const filename = form.dataset.filename ?? 'config.conf';
  const fields = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-field]')];
  const mode = form.querySelector<HTMLSelectElement>('[data-field="mode"]');
  const staticOptions = form.querySelector<HTMLElement>('[data-static-options]');
  const phpSocketField = form.querySelector<HTMLElement>('[data-php-socket-field]');
  const values = () => Object.fromEntries(fields.map((field) => [field.dataset.field!, field instanceof HTMLInputElement && field.type === 'checkbox' ? String(field.checked) : field.value.trim()]));
  const validUpstream = (value: string) => isValidDomain(value) || isValidIPv4(value);
  const render = () => {
    const v = values();
    let issue = '';
    if (!v.domain || !isValidDomain(v.domain)) issue = 'Nhập domain hợp lệ, ví dụ app.example.com.';
    else if (v.mode === 'proxy' && v.upstream && !validUpstream(v.upstream)) issue = 'Upstream host không hợp lệ.';
    else if (v.mode === 'proxy' && v.port && !isValidPort(v.port)) issue = 'Port phải nằm trong khoảng 1–65535.';
    else if (v.bodySize && !/^\d+[kKmMgG]?$/.test(v.bodySize)) issue = 'Max body size dùng dạng số + đơn vị, ví dụ 5m hoặc 128k.';
    else if ((v.mode === 'static' || v.mode === 'php-fpm') && (!v.root?.startsWith('/') || v.root.includes('..') || !/^\/[a-zA-Z0-9_./-]+$/.test(v.root))) issue = 'Web root phải là absolute path đơn giản, không có khoảng trắng hoặc ..';
    else if (v.mode === 'php-fpm' && (!v.phpSocket?.startsWith('/') || v.phpSocket.includes('..') || !/^\/[a-zA-Z0-9_./-]+$/.test(v.phpSocket))) issue = 'PHP-FPM socket phải là absolute path đơn giản.';
    else if (Object.values(v).some((value) => !isSafeToken(value))) issue = 'Input không được chứa xuống dòng hoặc ký tự điều khiển.';
    if (error) error.textContent = issue;
    const code = v.mode === 'static'
      ? generateNginxStatic({ domain: v.domain || 'app.example.com', root: v.root || '/var/www/app/dist', ipv6: v.ipv6 === 'true', assetCache: v.assetCache === 'true', blockHidden: v.blockHidden === 'true' })
      : v.mode === 'php-fpm'
        ? generateNginxPhpFpm({ domain: v.domain || 'app.example.com', root: v.root || '/var/www/app', phpSocket: v.phpSocket || '/run/php/php8.3-fpm.sock', ipv6: v.ipv6 === 'true' })
      : generateNginxProxy({ domain: v.domain || 'app.example.com', upstream: v.upstream || '127.0.0.1', port: v.port || '3000', bodySize: v.bodySize || '5m', websocket: v.websocket === 'true' });
    if (output) output.textContent = issue ? '# Sửa input để xem cấu hình.' : code;
  };
  const syncMode = () => {
    const isStatic = mode?.value === 'static';
    const isPhp = mode?.value === 'php-fpm';
    staticOptions?.toggleAttribute('hidden', !(isStatic || isPhp));
    phpSocketField?.toggleAttribute('hidden', !isPhp);
    staticOptions?.querySelectorAll<HTMLInputElement>('input').forEach((input) => { input.disabled = !(isStatic || isPhp); });
    if (phpSocketField) phpSocketField.querySelector('input')?.toggleAttribute('disabled', !isPhp);
  };
  fields.forEach((field) => field.addEventListener('input', render));
  mode?.addEventListener('input', syncMode);
  mode?.addEventListener('change', syncMode);
  form.querySelector('[data-reset]')?.addEventListener('click', () => { fields.forEach((field) => { if (field instanceof HTMLInputElement && field.type === 'checkbox') field.checked = field.defaultChecked; else if (field instanceof HTMLSelectElement) field.selectedIndex = 0; else if (field instanceof HTMLInputElement) field.value = field.defaultValue; }); syncMode(); render(); });
  form.querySelector('[data-copy]')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(output?.textContent ?? ''); if (feedback) feedback.textContent = 'Đã copy cấu hình.'; } catch { if (feedback) feedback.textContent = 'Không copy được. Hãy chọn và copy thủ công.'; } });
  form.querySelector('[data-download]')?.addEventListener('click', () => { const blob = new Blob([output?.textContent ?? ''], {type:'text/plain;charset=utf-8'}); const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = filename; link.click(); URL.revokeObjectURL(link.href); });
  syncMode();
  render();
}
