import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { remarkSafety } from './src/lib/remark-safety.mjs';
import { unified } from '@astrojs/markdown-remark';

export default defineConfig({
  site: 'https://server.tuantq.online',
  integrations: [sitemap()],
  markdown: {
    processor: unified({ remarkPlugins: [remarkSafety] }),
    shikiConfig: {
      theme: 'github-dark',
      wrap: false,
      langs: ['bash', 'shell', 'nginx', 'apache', 'yaml', 'json', 'php', 'javascript', 'typescript', 'html', 'css', 'ini', 'text'],
    },
  },
  build: { format: 'directory' },
});
