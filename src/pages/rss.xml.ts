import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { isPublished, byNewest } from '@/lib/content';
import { SITE } from '@/lib/site';
export async function GET(context: { site: URL }) {
  const posts = (await getCollection('articles', isPublished)).sort(byNewest);
  return rss({ title: SITE.name, description: SITE.description, site: context.site, items: posts.map((post) => ({ title: post.data.title, description: post.data.description, pubDate: post.data.updatedAt ?? post.data.publishedAt, link: `/articles/${post.id}/` })) });
}
