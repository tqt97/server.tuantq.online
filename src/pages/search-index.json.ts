import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { isPublished, articleUrl } from '@/lib/content';
export const GET: APIRoute = async () => {
  const articles = await getCollection('articles', isPublished);
  const records = articles.map((article) => ({ title: article.data.title, description: article.data.description, category: article.data.category, tags: article.data.tags, href: articleUrl(article), body: (article.body ?? '').replace(/[`*_>#\[\]()!-]/g, ' ').replace(/\s+/g, ' ').slice(0, 12000) }));
  return new Response(JSON.stringify(records), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
};
