import { ChevronRight, Phone, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Link from 'next/link';
import { Suspense } from 'react';
import { CatalogBrowser } from '@/components/CatalogBrowser';
import { siteConfig } from '@/config/site';
import { getActiveProducts, getCategories } from '@/lib/catalog/repository';
import { Locale } from '@/lib/catalog/schema';
import { buildBreadcrumbJsonLd } from '@/lib/seo/jsonld';
import { buildAlternates, formatLocalizedUrl, resolveSiteBaseUrl } from '@/lib/seo/metadata';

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

  const [t, tn, products, categories] = await Promise.all([
    getTranslations('catalog'),
    getTranslations('nav'),
    getActiveProducts(),
    getCategories(),
  ]);

  const baseUrl = resolveSiteBaseUrl();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: tn('home'), url: formatLocalizedUrl(baseUrl, loc, '') },
    { name: tn('catalog'), url: formatLocalizedUrl(baseUrl, loc, '/cataleg') },
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-muted)]"
      >
        <Link href={`/${loc}`} className="inline-flex min-h-8 items-center hover:text-[var(--accent)]">
          {tn('home')}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="font-semibold text-[var(--fg)]" aria-current="page">
          {tn('catalog')}
        </span>
      </nav>

      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-end">
        <div className="max-w-3xl">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl">
            {t('title')}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[var(--fg-muted)]">{t('subtitle')}</p>
        </div>
        <span className="tabular-nums inline-flex w-fit shrink-0 items-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-1.5 text-xs font-bold text-[var(--accent)]">
          {t('resultsCount', { count: products.length })}
        </span>
      </div>

      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />}>
        <CatalogBrowser
          locale={loc}
          products={products}
          categories={categories}
        />
      </Suspense>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--fg)]">{t('clinicalSupportTitle')}</h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--fg-muted)]">
                {t('clinicalSupportDesc')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/${loc}/contacte`}
              className="inline-flex min-h-12 items-center rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
            >
              {t('requestQuote')}
            </Link>
            <a
              href={siteConfig.contact.phoneHref}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Phone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              {t('callSpecialist')}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
