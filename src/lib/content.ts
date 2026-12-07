import type { CollectionEntry } from 'astro:content';

export type Article = CollectionEntry<'articles'>;
export const isPublished = (article: Article) => article.data.status === 'published';
export const byNewest = (a: Article, b: Article) =>
  (b.data.publishedAt?.valueOf() ?? 0) - (a.data.publishedAt?.valueOf() ?? 0);
export const articleUrl = (article: Article) => `/articles/${article.id}/`;
export const formatDate = (date?: Date) => date
  ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(date)
  : 'Đang cập nhật';
