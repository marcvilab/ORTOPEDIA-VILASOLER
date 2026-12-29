import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import { CatalogBrowser } from '@/components/CatalogBrowser';
import { getActiveProducts, getCategories } from '@/lib/catalog/repository';
import { Locale } from '@/lib/catalog/schema';
import { buildAlternates } from '@/lib/seo/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc = locale as Locale;
  const t = await getTranslations({ locale: loc, namespace: 'catalog' });
  return {
    title: `${t('title')} | Ortopèdia Soler`,
    description: t('subtitle'),
    alternates: buildAlternates(loc, {
      ca: '/cataleg',
      es: '/cataleg',
      en: '/cataleg',
      fr: '/cataleg',
    }),
  };
}

export default async function CatalogPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const t = await getTranslations('catalog');
  const [products, categories] = await Promise.all([
    getActiveProducts(),
    getCategories(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-8 max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl">
          {t('title')}
        </h1>
        <p className="mt-3 text-[var(--fg-muted)]">{t('subtitle')}</p>
      </div>

      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />}>
        <CatalogBrowser
          locale={loc}
          products={products}
          categories={categories}
        />
      </Suspense>
    </div>
  );
}
