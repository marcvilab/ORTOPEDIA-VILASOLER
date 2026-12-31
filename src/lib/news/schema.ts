import { z } from 'zod';
import { Locale } from '@/lib/catalog/schema';

export const NEWS_CATEGORIES = [
  'tecnologia',
  'ortesis',
  'mobilitat',
  'salut',
  'normativa',
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

const LocalizedTextSchema = z.object({
  ca: z.string().min(1),
  es: z.string().min(1),
  en: z.string().min(1),
  fr: z.string().min(1),
});

const LocalizedParagraphsSchema = z.object({
  ca: z.array(z.string().min(1)).min(1),
  es: z.array(z.string().min(1)).min(1),
  en: z.array(z.string().min(1)).min(1),
  fr: z.array(z.string().min(1)).min(1),
});

export const NewsSourceSchema = z.object({
  label: z.string().min(1),
  url: z.string().url(),
});

export const NewsArticleSchema = z.object({
  id: z.string().min(1),
  slugs: LocalizedTextSchema,
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  category: z.enum(NEWS_CATEGORIES),
  readingMinutes: z.number().int().positive(),
  author: z.string().min(1),
  featured: z.boolean().optional(),
  title: LocalizedTextSchema,
  excerpt: LocalizedTextSchema,
  body: LocalizedParagraphsSchema,
  tags: z.array(z.string().min(1)).default([]),
  sources: z.array(NewsSourceSchema).default([]),
  relatedServiceIds: z.array(z.string().min(1)).default([]),
  relatedCategoryIds: z.array(z.string().min(1)).default([]),
});

export type NewsArticle = z.infer<typeof NewsArticleSchema>;
export const NewsCollectionSchema = z.array(NewsArticleSchema);

export function getArticleSlug(article: NewsArticle, locale: Locale): string {
  return article.slugs[locale] || article.slugs.ca;
}
