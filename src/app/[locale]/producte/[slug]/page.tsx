import { ArrowLeft, ChevronRight, Info, Phone, ShieldAlert } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ProductGallery } from '@/components/ProductGallery';
import { siteConfig } from '@/config/site';
import { getActiveProducts, getProductBySlug } from '@/lib/catalog/repository';
import { LOCALES, Locale } from '@/lib/catalog/schema';
import { getEnv } from '@/lib/env';
import { buildBreadcrumbJsonLd, buildProductJsonLd } from '@/lib/seo/jsonld';
import { buildAlternates } from '@/lib/seo/metadata';

export async function generateStaticParams() {
  const products = await getActiveProducts();
  const params: Array<{ locale: string; slug: string }> = [];
  for (const product of products) {
    for (const locale of LOCALES) {
      params.push({ locale, slug: product.slugs[locale] });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = locale as Locale;
  const match = await getProductBySlug(loc, slug);
  if (!match) return {};
  const { product } = match;

  return {
    title: product.seo.title[loc],
    description: product.seo.description[loc],
    alternates: buildAlternates(loc, {
      ca: `/producte/${product.slugs.ca}`,
      es: `/producte/${product.slugs.es}`,
      en: `/producte/${product.slugs.en}`,
      fr: `/producte/${product.slugs.fr}`,
    }),
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const match = await getProductBySlug(loc, slug);
  if (!match) {
    notFound();
  }
  if (match.canonicalRedirectSlug) {
    permanentRedirect(`/${loc}/producte/${match.canonicalRedirectSlug}`);
  }
  const { product } = match;

  const t = await getTranslations('catalog');
  const tn = await getTranslations('nav');
  const baseUrl = getEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');

  const productJsonLd = buildProductJsonLd(product, loc, baseUrl);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: tn('home'), url: `${baseUrl}/${loc}` },
    { name: tn('catalog'), url: `${baseUrl}/${loc}/cataleg` },
    { name: product.name[loc], url: `${baseUrl}/${loc}/producte/${product.slugs[loc]}` },
  ]);

  const isMachineTranslated =
    loc !== 'ca' &&
    product.translations[loc]?.status === 'machine';

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-muted)]">
        <Link href={`/${loc}`} className="hover:text-[var(--accent)]">
          {tn('home')}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href={`/${loc}/cataleg`} className="hover:text-[var(--accent)]">
          {tn('catalog')}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="font-semibold text-[var(--fg)]">{product.name[loc]}</span>
      </nav>

      <Link
        href={`/${loc}/cataleg`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--accent)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToCatalog')}
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <ProductGallery
            images={product.images}
            productName={product.name[loc]}
            locale={loc}
          />
        </div>

        <div className="space-y-6 lg:col-span-6">
          {product.brand && (
            <span className="inline-block rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
              {product.brand}
            </span>
          )}
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl">
            {product.name[loc]}
          </h1>

          <p className="text-lg font-bold text-[var(--accent)]">
            {product.price.displayMode === 'price' && product.price.amount !== null
              ? `${product.price.amount.toFixed(2)} €`
              : t('quoteOnly')}
          </p>

          <p className="leading-relaxed text-[var(--fg-muted)]">
            {product.description[loc] || product.shortDescription[loc]}
          </p>

          {isMachineTranslated && (
            <div className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 text-xs text-[var(--fg-muted)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
              <p>{t('machineTranslationNotice')}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href={`/${loc}/contacte?product=${encodeURIComponent(product.name[loc])}`}
              className="inline-flex min-h-12 items-center rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
            >
              {t('requestQuote')}
            </Link>
            <a
              href={siteConfig.contact.phoneHref}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)]"
            >
              <Phone className="h-4 w-4 text-[var(--accent)]" />
              {t('callSpecialist')}
            </a>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs leading-relaxed text-[var(--fg-muted)]">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
            <p>{t('medicalNotice')}</p>
          </div>

          {product.specs.length > 0 && (
            <div className="pt-4">
              <h2 className="text-lg font-bold text-[var(--fg)]">{t('specsTitle')}</h2>
              <dl className="mt-3 divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                {product.specs.map((spec) => (
                  <div key={spec.key} className="grid grid-cols-2 gap-4 px-4 py-3 text-sm">
                    <dt className="font-semibold text-[var(--fg)]">{spec.label[loc]}</dt>
                    <dd className="text-[var(--fg-muted)]">{spec.value[loc]}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
