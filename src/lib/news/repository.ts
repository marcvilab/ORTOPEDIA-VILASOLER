import fs from 'node:fs/promises';
import path from 'node:path';
import { Locale } from '@/lib/catalog/schema';
import { NewsArticle, NewsCollectionSchema } from './schema';

const ARTICLES_PATH = path.join(process.cwd(), 'data', 'news', 'articles.json');

let cachedArticles: NewsArticle[] | null = null;

export async function getAllArticles(): Promise<NewsArticle[]> {
  if (cachedArticles && process.env.NODE_ENV === 'production') {
    return cachedArticles;
  }
  try {
    const raw = await fs.readFile(ARTICLES_PATH, 'utf8');
    const parsed = NewsCollectionSchema.parse(JSON.parse(raw));
    const sorted = [...parsed].sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt)
    );
    cachedArticles = sorted;
    return sorted;
  } catch {
    return [];
  }
}

export async function getLatestArticles(limit = 3): Promise<NewsArticle[]> {
  const all = await getAllArticles();
  return all.slice(0, limit);
}

export async function getArticleBySlug(
  locale: Locale,
  slug: string
): Promise<NewsArticle | null> {
  const all = await getAllArticles();
  return (
    all.find(
      (a) =>
        a.slugs[locale] === slug ||
        a.slugs.ca === slug ||
        a.slugs.es === slug ||
        a.slugs.en === slug ||
        a.slugs.fr === slug
    ) ?? null
  );
}
