import type { APIRoute } from 'astro';
const site = 'https://server.tuantq.online';
export const GET: APIRoute = () => new Response(`User-agent: *\nAllow: /\nSitemap: ${site}/sitemap-index.xml\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
