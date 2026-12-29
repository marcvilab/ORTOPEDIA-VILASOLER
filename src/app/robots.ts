import type { MetadataRoute } from 'next';
import { getEnv } from '@/lib/env';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  const { NEXT_PUBLIC_ENABLE_INDEXING, NEXT_PUBLIC_SITE_URL } = getEnv();
  const base = NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');

  if (NEXT_PUBLIC_ENABLE_INDEXING !== 'true') {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    };
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/'],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
