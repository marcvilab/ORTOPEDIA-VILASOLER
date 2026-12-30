import { Newspaper } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Link from 'next/link';
import { NewsListClient } from '@/components/NewsListClient';
import { Locale } from '@/lib/catalog/schema';
import { getAllArticles } from '@/lib/news/repository';
import { buildBlogJsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/jsonld';
import { buildAlternates, formatLocalizedUrl, resolveSiteBaseUrl } from '@/lib/seo/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc = locale as Locale;
  const t = await getTranslations({ locale: loc, namespace: 'news' });

  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: buildAlternates(loc, {
      ca: '/novetats',
      es: '/novetats',
      en: '/novetats',
      fr: '/novetats',
    }),
  };
}

export default async function NewsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const [t, tn, articles] = await Promise.all([
    getTranslations('news'),
    getTranslations('nav'),
    getAllArticles(),
  ]);

  const baseUrl = resolveSiteBaseUrl();
  const blogJsonLd = buildBlogJsonLd(baseUrl, loc, t('metaTitle'), t('metaDescription'));
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: tn('home'), url: formatLocalizedUrl(baseUrl, loc, '') },
    { name: t('title'), url: formatLocalizedUrl(baseUrl, loc, '/novetats') },
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-medium text-[var(--fg-muted)]">
        <Link href={`/${loc}`} className="hover:text-[var(--accent)]">
          {tn('home')}
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-bold text-[var(--fg)]">
          {t('title')}
        </span>
      </nav>

      <header className="mb-10 max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
          <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
          {t('badge')}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl">
          {t('title')}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--fg-muted)]">
          {t('subtitle')}
        </p>
      </header>

      <NewsListClient articles={articles} />
    </div>
  );
}
