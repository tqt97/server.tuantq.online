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
  if (!/^status:\s*[\"']?(draft|published)[\"']?\s*$/m.test(fm)) errors.push(`${name}: status must be draft or published`);
  const body = source.slice(match[0].length);
  const fences = (body.match(/^```/gm) ?? []).length;
  if (fences % 2 !== 0) errors.push(`${name}: unmatched fenced code block`);
  const htmlLines = body.split(/\r?\n/).filter((line) => /^\s*<(?:script|iframe|object|embed|style|svg|img|div|span)\b/i.test(line));
  if (htmlLines.length) errors.push(`${name}: raw HTML is forbidden; use Markdown`);
  if (!/^##\s+Mục tiêu|^##\s+Mô hình|^##\s+Chọn|^##\s+.+/m.test(body)) errors.push(`${name}: add meaningful section headings`);
}
await walk(root);
if (errors.length) { console.error(errors.map((error) => `✗ ${error}`).join('\n')); process.exit(1); }
console.log('Content validation passed.');
