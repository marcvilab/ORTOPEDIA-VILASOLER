import type { MetadataRoute } from 'next';
import { getActiveProducts } from '@/lib/catalog/repository';
import { LOCALES } from '@/lib/catalog/schema';
import { getAllArticles } from '@/lib/news/repository';
import { getArticleSlug } from '@/lib/news/schema';
import {
  buildSitemapEntries,
  formatLocalizedUrl,
  isTrailingSlashEnabled,
  resolveSiteBaseUrl,
} from '@/lib/seo/metadata';

export const dynamic = 'force-static';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = resolveSiteBaseUrl();
  const [products, articles] = await Promise.all([
    getActiveProducts(),
    getAllArticles(),
  ]);
  const trailingSlash = isTrailingSlashEnabled();

  const baseEntries = buildSitemapEntries({
    baseUrl,
    products,
    trailingSlash,
  });

  const newsIndexEntries: MetadataRoute.Sitemap = LOCALES.map((locale) => {
    const languages: Record<string, string> = {};
    for (const altLocale of LOCALES) {
      languages[altLocale] = formatLocalizedUrl(baseUrl, altLocale, '/novetats', trailingSlash);
    }
    languages['x-default'] = formatLocalizedUrl(baseUrl, 'ca', '/novetats', trailingSlash);
    return {
      url: formatLocalizedUrl(baseUrl, locale, '/novetats', trailingSlash),
      lastModified: articles[0] ? new Date(`${articles[0].publishedAt}T00:00:00Z`) : new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
      alternates: { languages },
    };
  });

  const articleEntries: MetadataRoute.Sitemap = [];
  for (const article of articles) {
    const languages: Record<string, string> = {};
    for (const altLocale of LOCALES) {
      languages[altLocale] = formatLocalizedUrl(
        baseUrl,
        altLocale,
        `/novetats/${getArticleSlug(article, altLocale)}`,
        trailingSlash
      );
    }
    languages['x-default'] = formatLocalizedUrl(
      baseUrl,
      'ca',
      `/novetats/${getArticleSlug(article, 'ca')}`,
      trailingSlash
    );
    for (const locale of LOCALES) {
      articleEntries.push({
        url: formatLocalizedUrl(
          baseUrl,
          locale,
          `/novetats/${getArticleSlug(article, locale)}`,
          trailingSlash
        ),
        lastModified: new Date(`${article.updatedAt || article.publishedAt}T00:00:00Z`),
        changeFrequency: 'monthly',
        priority: 0.7,
        alternates: { languages },
      });
    }
  }

  return [...baseEntries, ...newsIndexEntries, ...articleEntries];
}
