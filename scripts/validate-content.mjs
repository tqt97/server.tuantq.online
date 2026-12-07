import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = new URL('../src/content/articles/', import.meta.url).pathname;
const required = ['title', 'description', 'category', 'tags', 'status'];
const errors = [];
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (entry.name.endsWith('.md')) await validate(file);
  }
}
async function validate(file) {
  const source = await readFile(file, 'utf8');
  const name = relative(root, file);
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) { errors.push(`${name}: missing YAML front matter`); return; }
  const fm = match[1];
  for (const field of required) if (!new RegExp(`^${field}:\\s*\\S`, 'm').test(fm)) errors.push(`${name}: missing ${field}`);
  const status = fm.match(/^status:\s*[\"']?(draft|published)[\"']?\s*$/m)?.[1];
  if (!status) errors.push(`${name}: status must be draft or published`);
  if (status === 'published' && !/^publishedAt:\s*\S/m.test(fm)) errors.push(`${name}: published articles require publishedAt`);
  const body = source.slice(match[0].length);
  const fences = (body.match(/^```/gm) ?? []).length;
  if (fences % 2 !== 0) errors.push(`${name}: unmatched fenced code block`);
  const htmlLines = body.split(/\r?\n/).filter((line) => /^\s*<(?:script|iframe|object|embed|style|svg|img|div|span)\b/i.test(line));
  if (htmlLines.length) errors.push(`${name}: raw HTML is forbidden; use Markdown`);
  const headings = [...body.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].trim().toLocaleLowerCase('vi'));
  if (!headings.length) errors.push(`${name}: add meaningful section headings`);
  if (name !== '_template.md') {
    const has = (pattern) => headings.some((heading) => pattern.test(heading));
    if (!has(/mục tiêu|mô hình|chọn|phạm vi|điều kiện|preflight|nguyên tắc|biểu thị/)) errors.push(`${name}: missing goal/scope/preflight section`);
    if (!has(/verify|xác minh|xác nhận|kiểm tra|test|nạp|cấp chứng chỉ|deploy|triage|validate/)) errors.push(`${name}: missing verification section`);
    if (!has(/lỗi|failure|troubleshoot|sự cố|502|debug/)) errors.push(`${name}: missing troubleshooting section`);
    if (!has(/rollback|phục hồi|quay lui|khi không cần/)) errors.push(`${name}: missing rollback/recovery section`);
    if (!has(/nguồn tham khảo|tham khảo|references/)) errors.push(`${name}: missing references section`);
  }
}
await walk(root);
if (errors.length) { console.error(errors.map((error) => `✗ ${error}`).join('\n')); process.exit(1); }
console.log('Content validation passed.');
