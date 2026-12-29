import type { Metadata, MetadataRoute } from 'next';
import { LOCALES, Locale, Product } from '@/lib/catalog/schema';
import { getEnv } from '@/lib/env';

export function isTrailingSlashEnabled(): boolean {
  return (
    process.env.GITHUB_PAGES === 'true' ||
    process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true'
  );
}

export function resolveSiteBaseUrl(): string {
  const base = getEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
  if (basePath && !base.endsWith(basePath)) {
    return `${base}${basePath}`;
  }
  return base;
}

export function formatLocalizedUrl(
  baseUrl: string,
  locale: Locale,
  routePath: string,
  trailingSlash = isTrailingSlashEnabled()
): string {
  const base = baseUrl.replace(/\/$/, '');
  const cleanPath = routePath
    ? routePath.startsWith('/')
      ? routePath
      : `/${routePath}`
    : '';
  const url = `${base}/${locale}${cleanPath}`.replace(/\/$/, '');
  return trailingSlash ? `${url}/` : url;
}

export function buildAlternates(
  locale: Locale,
  pathsByLocale: Record<Locale, string>
): Metadata['alternates'] {
  const base = resolveSiteBaseUrl();
  const trailingSlash = isTrailingSlashEnabled();

  const languages: Record<string, string> = {};
  for (const loc of LOCALES) {
    languages[loc] = formatLocalizedUrl(base, loc, pathsByLocale[loc], trailingSlash);
  }
  languages['x-default'] = formatLocalizedUrl(base, 'ca', pathsByLocale.ca, trailingSlash);

  return {
    canonical: formatLocalizedUrl(base, locale, pathsByLocale[locale], trailingSlash),
    languages,
  };
}

export function buildSitemapEntries(params: {
  baseUrl: string;
  products: Product[];
  trailingSlash: boolean;
  now?: Date;
}): MetadataRoute.Sitemap {
  const { baseUrl, products, trailingSlash, now = new Date() } = params;
  const base = baseUrl.replace(/\/$/, '');
  const staticPaths = ['', '/cataleg', '/serveis', '/nosaltres', '/contacte'];

  const entries: MetadataRoute.Sitemap = [];

  for (const p of staticPaths) {
    const languages: Record<string, string> = {};
    for (const l of LOCALES) {
      languages[l] = formatLocalizedUrl(base, l, p, trailingSlash);
    }
    languages['x-default'] = formatLocalizedUrl(base, 'ca', p, trailingSlash);

    for (const locale of LOCALES) {
      entries.push({
        url: formatLocalizedUrl(base, locale, p, trailingSlash),
        lastModified: now,
        changeFrequency: p === '' || p === '/cataleg' ? 'weekly' : 'monthly',
        priority: p === '' ? 1.0 : p === '/cataleg' || p === '/serveis' ? 0.9 : 0.7,
        alternates: { languages },
      });
    }
  }

  for (const prod of products) {
    const languages: Record<string, string> = {};
    for (const l of LOCALES) {
      languages[l] = formatLocalizedUrl(
        base,
        l,
        `/producte/${prod.slugs[l]}`,
        trailingSlash
      );
    }
    languages['x-default'] = formatLocalizedUrl(
      base,
      'ca',
      `/producte/${prod.slugs.ca}`,
      trailingSlash
    );

    for (const locale of LOCALES) {
      entries.push({
        url: formatLocalizedUrl(
          base,
          locale,
          `/producte/${prod.slugs[locale]}`,
          trailingSlash
        ),
        lastModified: new Date(prod.syncMeta.lastChangedAt),
        changeFrequency: 'monthly',
        priority: prod.featured ? 0.8 : 0.7,
        alternates: { languages },
      });
    }
  }

  return entries;
}
