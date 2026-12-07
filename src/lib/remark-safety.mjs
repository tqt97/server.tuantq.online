const allowedProtocols = /^(https?:|mailto:|tel:|#|\/)/i;
function walk(node, file) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'html') file.fail('Raw HTML bị tắt trong Markdown. Dùng component đã kiểm soát hoặc cú pháp Markdown.', node);
  if ((node.type === 'link' || node.type === 'image') && typeof node.url === 'string') {
    const url = node.url.trim();
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !allowedProtocols.test(url)) {
      file.fail(`URL scheme không được phép: ${url.split(':', 1)[0]}`, node);
    }
  }
  for (const child of node.children ?? []) walk(child, file);
}
export function remarkSafety() { return (tree, file) => walk(tree, file); }
