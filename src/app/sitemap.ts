import type { MetadataRoute } from 'next';
import { getActiveProducts } from '@/lib/catalog/repository';
import {
  buildSitemapEntries,
  isTrailingSlashEnabled,
  resolveSiteBaseUrl,
} from '@/lib/seo/metadata';

export const dynamic = 'force-static';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = resolveSiteBaseUrl();
  const products = await getActiveProducts();
  const trailingSlash = isTrailingSlashEnabled();

  return buildSitemapEntries({
    baseUrl,
    products,
    trailingSlash,
  });
}
