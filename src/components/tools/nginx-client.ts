const form = document.querySelector<HTMLElement>('[data-generator]');
if (form) {
  const output = form.querySelector<HTMLElement>('[data-output]');
  const error = form.querySelector<HTMLElement>('[data-error]');
  const feedback = form.querySelector<HTMLElement>('[data-feedback]');
  const template = form.dataset.template ?? '';
  const filename = form.dataset.filename ?? 'config.conf';
  const fields = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-field]')];
  const values = () => Object.fromEntries(fields.map((field) => [field.dataset.field!, field instanceof HTMLInputElement && field.type === 'checkbox' ? String(field.checked) : field.value.trim()]));
  const validHost = (value: string) => /^[a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?$/.test(value) && !value.includes('..');
  const safeToken = (value: string) => !/[\r\n\0]/.test(value);
  const render = () => {
    const v = values();
    let issue = '';
    if (!v.domain || !validHost(v.domain)) issue = 'Nhập domain hợp lệ, ví dụ app.example.com.';
    else if (v.mode === 'proxy' && v.upstream && !validHost(v.upstream) && !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(v.upstream)) issue = 'Upstream host không hợp lệ.';
    else if (v.mode === 'proxy' && v.port && (!/^\d+$/.test(v.port) || Number(v.port) < 1 || Number(v.port) > 65535)) issue = 'Port phải nằm trong khoảng 1–65535.';
    else if (v.bodySize && !/^\d+[kKmMgG]?$/.test(v.bodySize)) issue = 'Max body size dùng dạng số + đơn vị, ví dụ 5m hoặc 128k.';
    else if (v.mode === 'static' && (!v.root?.startsWith('/') || v.root.includes('..') || !/^\/[a-zA-Z0-9_./-]+$/.test(v.root))) issue = 'Web root phải là absolute path đơn giản, không có khoảng trắng hoặc ..';
    else if (Object.values(v).some((value) => !safeToken(value))) issue = 'Input không được chứa xuống dòng hoặc ký tự điều khiển.';
    if (error) error.textContent = issue;
    const base = template.replaceAll('{{domain}}', v.domain || 'app.example.com').replaceAll('{{upstream}}', v.upstream || '127.0.0.1').replaceAll('{{port}}', v.port || '3000').replaceAll('{{bodySize}}', v.bodySize || '5m').replaceAll('{{root}}', v.root || '/var/www/app/dist').replaceAll('{{websocket}}', v.websocket === 'true' ? '        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection "upgrade";\n' : '');
    const code = v.mode === 'static' ? `server {\n    listen 80;\n    server_name ${v.domain || 'app.example.com'};\n\n    root ${v.root || '/var/www/app/dist'};\n    index index.html;\n\n    location / {\n        try_files $uri $uri/ =404;\n    }\n}\n` : base;
    if (output) output.textContent = issue ? '# Sửa input để xem cấu hình.' : code;
  };
  fields.forEach((field) => field.addEventListener('input', render));
  form.querySelector('[data-reset]')?.addEventListener('click', () => { fields.forEach((field) => { if (field instanceof HTMLInputElement && field.type === 'checkbox') field.checked = field.defaultChecked; else if (field instanceof HTMLSelectElement) field.selectedIndex = 0; else if (field instanceof HTMLInputElement) field.value = field.defaultValue; }); render(); });
  form.querySelector('[data-copy]')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(output?.textContent ?? ''); if (feedback) feedback.textContent = 'Đã copy cấu hình.'; } catch { if (feedback) feedback.textContent = 'Không copy được. Hãy chọn và copy thủ công.'; } });
  form.querySelector('[data-download]')?.addEventListener('click', () => { const blob = new Blob([output?.textContent ?? ''], {type:'text/plain;charset=utf-8'}); const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = filename; link.click(); URL.revokeObjectURL(link.href); });
  render();
}
