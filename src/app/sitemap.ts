import type { MetadataRoute } from 'next';
import { getActiveProducts } from '@/lib/catalog/repository';
import { LOCALES } from '@/lib/catalog/schema';
import { getEnv } from '@/lib/env';

export const dynamic = 'force-static';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const products = await getActiveProducts();
  const staticPaths = ['', '/cataleg', '/serveis', '/nosaltres', '/contacte'];

  const entries: MetadataRoute.Sitemap = [];

  for (const p of staticPaths) {
    for (const locale of LOCALES) {
      const languages: Record<string, string> = {};
      for (const l of LOCALES) {
        languages[l] = `${base}/${l}${p}`;
      }
      entries.push({
        url: `${base}/${locale}${p}`,
        lastModified: new Date(),
        alternates: { languages },
      });
    }
  }

  for (const prod of products) {
    const languages: Record<string, string> = {};
    for (const l of LOCALES) {
      languages[l] = `${base}/${l}/producte/${prod.slugs[l]}`;
    }
    for (const locale of LOCALES) {
      entries.push({
        url: `${base}/${locale}/producte/${prod.slugs[locale]}`,
        lastModified: new Date(prod.syncMeta.lastChangedAt),
        alternates: { languages },
      });
    }
  }

  return entries;
}
