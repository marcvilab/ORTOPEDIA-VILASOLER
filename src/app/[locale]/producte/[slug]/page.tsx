import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Info,
  MapPin,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ProductGallery } from '@/components/ProductGallery';
import { siteConfig } from '@/config/site';
import {
  getActiveProducts,
  getCategories,
  getProductBySlug,
} from '@/lib/catalog/repository';
import { Category, LOCALES, Locale, Product, ProductImage } from '@/lib/catalog/schema';
import { resolveMediaUrl } from '@/lib/media-url';
import { buildBreadcrumbJsonLd, buildProductJsonLd } from '@/lib/seo/jsonld';
import { buildAlternates, formatLocalizedUrl, resolveSiteBaseUrl } from '@/lib/seo/metadata';

const SIZE_VARIANT_REGEX = /-(large|thickbox|home|medium|small|cart)\//i;

const FALLBACK_PARENT_MAP: Record<string, string> = {
  'cat-13': 'cat-2',
  'cat-14': 'cat-2',
  'cat-15': 'cat-2',
  'cat-16': 'cat-2',
  'cat-18': 'cat-2',
  'cat-19': 'cat-2',
  'cat-20': 'cat-3',
  'cat-21': 'cat-3',
  'cat-22': 'cat-3',
  'cat-23': 'cat-3',
  'cat-24': 'cat-3',
  'cat-25': 'cat-4',
  'cat-26': 'cat-4',
  'cat-27': 'cat-4',
  'cat-28': 'cat-4',
  'cat-29': 'cat-4',
  'cat-37': 'cat-4',
  'cat-30': 'cat-8',
  'cat-31': 'cat-8',
  'cat-32': 'cat-8',
  'cat-41': 'cat-8',
};

function formatCategoryName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) return trimmed;
  if (trimmed === trimmed.toUpperCase() && trimmed !== trimmed.toLowerCase()) {
    const lower = trimmed.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
  return trimmed;
}

function getPrimaryHighResImage(images: ProductImage[]): ProductImage | undefined {
  if (images.length === 0) return undefined;
  const first = images[0]!;
  const canonicalKey = first.sourceUrl
    ? first.sourceUrl.replace(SIZE_VARIANT_REGEX, '/')
    : first.id;

  let best = first;
  for (const img of images) {
    const key = img.sourceUrl ? img.sourceUrl.replace(SIZE_VARIANT_REGEX, '/') : img.id;
    if (key === canonicalKey && img.width * img.height > best.width * best.height) {
      best = img;
    }
  }
  return best;
}

function getRelatedProducts(
  current: Product,
  allProducts: Product[],
  categoryById: Map<string, Category>,
  limit = 4
): Product[] {
  const currentParentId =
    categoryById.get(current.categoryId)?.parentId ??
    FALLBACK_PARENT_MAP[current.categoryId] ??
    null;

  const currentTagSet = new Set([current.categoryId, ...current.subcategoryIds]);

  const scored = allProducts
    .filter((p) => p.id !== current.id)
    .map((candidate) => {
      let score = 0;
      if (candidate.categoryId === current.categoryId) {
        score += 100;
      }
      for (const subId of candidate.subcategoryIds) {
        if (currentTagSet.has(subId)) score += 60;
      }
      if (currentTagSet.has(candidate.categoryId)) {
        score += 50;
      }
      if (score === 0 && currentParentId) {
        const candidateParent =
          categoryById.get(candidate.categoryId)?.parentId ??
          FALLBACK_PARENT_MAP[candidate.categoryId] ??
          null;
        if (candidateParent === currentParentId || candidate.categoryId === currentParentId) {
          score += 20;
        }
      }
      if (score > 0 && candidate.featured) {
        score += 5;
      }
      return { product: candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((entry) => entry.product);
}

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

  const [match, allProducts, categories, t, tn] = await Promise.all([
    getProductBySlug(loc, slug),
    getActiveProducts(),
    getCategories(),
    getTranslations('catalog'),
    getTranslations('nav'),
  ]);

  if (!match) {
    notFound();
  }
  if (match.canonicalRedirectSlug) {
    permanentRedirect(`/${loc}/producte/${match.canonicalRedirectSlug}`);
  }
  const { product } = match;

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const nameCounts = new Map<string, number>();
  for (const c of categories) {
    const lower = formatCategoryName(c.name[loc]).toLowerCase();
    nameCounts.set(lower, (nameCounts.get(lower) ?? 0) + 1);
  }

  const getCategoryLabel = (cat: Category): string => {
    const base = formatCategoryName(cat.name[loc]);
    const pid = cat.parentId ?? FALLBACK_PARENT_MAP[cat.id] ?? null;
    if (pid && (nameCounts.get(base.toLowerCase()) ?? 0) > 1) {
      const parent = categoryById.get(pid);
      if (parent) {
        return `${formatCategoryName(parent.name[loc])} · ${base}`;
      }
    }
    return base;
  };

  const primaryCategory = categoryById.get(product.categoryId) ?? null;
  const parentCatId = primaryCategory
    ? primaryCategory.parentId ?? FALLBACK_PARENT_MAP[primaryCategory.id] ?? null
    : null;
  const parentCategory = parentCatId ? categoryById.get(parentCatId) ?? null : null;

  const relatedCategories = product.subcategoryIds
    .filter((id) => id !== product.categoryId)
    .map((id) => categoryById.get(id))
    .filter((c): c is Category => Boolean(c));

  const baseUrl = resolveSiteBaseUrl();
  const productJsonLd = buildProductJsonLd(product, loc, baseUrl);
  const catalogBaseUrl = formatLocalizedUrl(baseUrl, loc, '/cataleg');

  const breadcrumbItems: Array<{ name: string; url: string }> = [
    { name: tn('home'), url: formatLocalizedUrl(baseUrl, loc, '') },
    { name: tn('catalog'), url: catalogBaseUrl },
  ];
  if (parentCategory) {
    breadcrumbItems.push({
      name: getCategoryLabel(parentCategory),
      url: `${catalogBaseUrl}?cat=${parentCategory.id}`,
    });
  }
  if (primaryCategory) {
    breadcrumbItems.push({
      name: getCategoryLabel(primaryCategory),
      url: `${catalogBaseUrl}?cat=${primaryCategory.id}`,
    });
  }
  breadcrumbItems.push({
    name: product.name[loc],
    url: formatLocalizedUrl(baseUrl, loc, `/producte/${product.slugs[loc]}`),
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(breadcrumbItems);

  const isMachineTranslated =
    loc !== 'ca' && product.translations[loc]?.status === 'machine';

  const shortText = product.shortDescription[loc]?.trim() ?? '';
  const longText = product.description[loc]?.trim() ?? '';
  const showBothDescriptions =
    shortText.length > 0 &&
    longText.length > 0 &&
    shortText.replace(/\s+/g, ' ') !== longText.replace(/\s+/g, ' ');

  const availabilityText =
    product.availability === 'in_stock'
      ? t('availabilityInStock')
      : product.availability === 'on_order'
        ? t('availabilityOnOrder')
        : product.availability === 'out_of_stock'
          ? t('availabilityOutOfStock')
          : t('availabilityConsult');

  const referenceCode = product.source.sourceSku || product.medical.publicCatalogCode || null;
  const relatedProducts = getRelatedProducts(product, allProducts, categoryById, 4);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav
        aria-label="Breadcrumb"
        className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-muted)]"
      >
        <Link href={`/${loc}`} className="inline-flex min-h-8 items-center hover:text-[var(--accent)]">
          {tn('home')}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <Link
          href={`/${loc}/cataleg`}
          className="inline-flex min-h-8 items-center hover:text-[var(--accent)]"
        >
          {tn('catalog')}
        </Link>
        {parentCategory && (
          <>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <Link
              href={`/${loc}/cataleg?cat=${parentCategory.id}`}
              className="inline-flex min-h-8 items-center hover:text-[var(--accent)]"
            >
              {getCategoryLabel(parentCategory)}
            </Link>
          </>
        )}
        {primaryCategory && (
          <>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <Link
              href={`/${loc}/cataleg?cat=${primaryCategory.id}`}
              className="inline-flex min-h-8 items-center hover:text-[var(--accent)]"
            >
              {getCategoryLabel(primaryCategory)}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="font-semibold text-[var(--fg)]" aria-current="page">
          {product.name[loc]}
        </span>
      </nav>

      <Link
        href={
          primaryCategory
            ? `/${loc}/cataleg?cat=${primaryCategory.id}`
            : `/${loc}/cataleg`
        }
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--accent)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('backToCatalog')}
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="lg:sticky lg:top-24">
            <ProductGallery
              images={product.images}
              productName={product.name[loc]}
              locale={loc}
            />
          </div>
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            {primaryCategory && (
              <Link
                href={`/${loc}/cataleg?cat=${primaryCategory.id}`}
                className="inline-flex min-h-8 items-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)] transition hover:opacity-85"
              >
                {getCategoryLabel(primaryCategory)}
              </Link>
            )}
            {relatedCategories.map((subCat) => (
              <Link
                key={subCat.id}
                href={`/${loc}/cataleg?cat=${subCat.id}`}
                className="inline-flex min-h-8 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--fg-muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {getCategoryLabel(subCat)}
              </Link>
            ))}
            {product.brand && (
              <span className="inline-flex min-h-8 items-center rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--fg)]">
                {product.brand}
              </span>
            )}
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl">
            {product.name[loc]}
          </h1>

          <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <p className="tabular-nums text-base font-bold text-[var(--accent)] sm:text-lg">
              {product.price.displayMode === 'price' && product.price.amount !== null
                ? `${product.price.amount.toFixed(2)} €`
                : t('quoteOnly')}
            </p>
          </div>

          {showBothDescriptions ? (
            <div className="space-y-3">
              <p className="text-base font-medium leading-relaxed text-[var(--fg)]">
                {shortText}
              </p>
              <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
                {longText}
              </p>
            </div>
          ) : (
            <p className="whitespace-pre-line leading-relaxed text-[var(--fg-muted)]">
              {longText || shortText}
            </p>
          )}

          {isMachineTranslated && (
            <div className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 text-xs leading-relaxed text-[var(--fg-muted)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <p>{t('machineTranslationNotice')}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href={`/${loc}/contacte?product=${encodeURIComponent(product.name[loc])}`}
              className="inline-flex min-h-12 items-center rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] shadow-[var(--shadow-sm)] transition hover:bg-[var(--accent-hover)]"
            >
              {t('requestQuote')}
            </Link>
            <a
              href={siteConfig.contact.phoneHref}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-bold text-[var(--fg)] shadow-[var(--shadow-sm)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <Phone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              {t('callSpecialist')}
            </a>
          </div>

          {/* Technical specifications & product sheet */}
          <div className="pt-2">
            <h2 className="text-lg font-bold text-[var(--fg)]">{t('specsTitle')}</h2>
            <dl className="mt-3 divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]">
              {primaryCategory && (
                <div className="grid grid-cols-1 gap-1 px-4 py-3 text-sm sm:grid-cols-2 sm:gap-4">
                  <dt className="font-semibold text-[var(--fg)]">{t('categoryLabel')}</dt>
                  <dd className="text-[var(--fg-muted)]">
                    <Link
                      href={`/${loc}/cataleg?cat=${primaryCategory.id}`}
                      className="font-medium text-[var(--accent)] hover:underline"
                    >
                      {getCategoryLabel(primaryCategory)}
                    </Link>
                  </dd>
                </div>
              )}

              {product.brand && (
                <div className="grid grid-cols-1 gap-1 px-4 py-3 text-sm sm:grid-cols-2 sm:gap-4">
                  <dt className="font-semibold text-[var(--fg)]">{t('brandLabel')}</dt>
                  <dd className="text-[var(--fg-muted)]">{product.brand}</dd>
                </div>
              )}

              {referenceCode && (
                <div className="grid grid-cols-1 gap-1 px-4 py-3 text-sm sm:grid-cols-2 sm:gap-4">
                  <dt className="font-semibold text-[var(--fg)]">{t('referenceLabel')}</dt>
                  <dd className="tabular-nums font-mono text-xs text-[var(--fg-muted)] sm:text-sm">
                    {referenceCode}
                  </dd>
                </div>
              )}

              <div className="grid grid-cols-1 gap-1 px-4 py-3 text-sm sm:grid-cols-2 sm:gap-4">
                <dt className="font-semibold text-[var(--fg)]">{t('availabilityLabel')}</dt>
                <dd className="text-[var(--fg-muted)]">{availabilityText}</dd>
              </div>

              {product.specs.map((spec) => (
                <div
                  key={spec.key}
                  className="grid grid-cols-1 gap-1 px-4 py-3 text-sm sm:grid-cols-2 sm:gap-4"
                >
                  <dt className="font-semibold text-[var(--fg)]">{spec.label[loc]}</dt>
                  <dd className="text-[var(--fg-muted)]">
                    {spec.value[loc]}
                    {spec.unit && !spec.value[loc].includes(spec.unit) ? ` ${spec.unit}` : ''}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs leading-relaxed text-[var(--fg-muted)]">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <div>
                <p className="font-bold text-[var(--fg)]">{t('clinicalSupportTitle')}</p>
                <p className="mt-0.5">{t('clinicalSupportDesc')}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs leading-relaxed text-[var(--fg-muted)]">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <p>{t('medicalNotice')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Related products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-[var(--border)] pt-12">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[var(--fg)] sm:text-3xl">
                {t('relatedTitle')}
              </h2>
              <p className="mt-2 text-sm text-[var(--fg-muted)]">{t('relatedSubtitle')}</p>
            </div>
            {primaryCategory && (
              <Link
                href={`/${loc}/cataleg?cat=${primaryCategory.id}`}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
              >
                {t('viewCategory')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((rel) => {
              const relImg = getPrimaryHighResImage(rel.images);
              const relCat = categoryById.get(rel.categoryId);
              const relHref = `/${loc}/producte/${rel.slugs[loc]}`;
              return (
                <article
                  key={rel.id}
                  className="clinical-card group flex flex-col overflow-hidden rounded-2xl"
                >
                  <Link
                    href={relHref}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="relative block aspect-[4/3] w-full overflow-hidden bg-[var(--surface-muted)]"
                  >
                    {relImg ? (
                      <Image
                        src={resolveMediaUrl(relImg.url)}
                        alt={relImg.alt[loc] || rel.name[loc]}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="object-contain p-4 transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                        placeholder={relImg.blurDataURL ? 'blur' : 'empty'}
                        blurDataURL={relImg.blurDataURL}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[var(--fg-muted)]">
                        Ortopèdia Soler
                      </div>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col p-4">
                    {relCat && (
                      <span className="inline-flex w-fit items-center rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                        {getCategoryLabel(relCat)}
                      </span>
                    )}
                    <h3 className="mt-2 line-clamp-2 text-base font-bold leading-snug text-[var(--fg)]">
                      <Link href={relHref} className="transition-colors hover:text-[var(--accent)]">
                        {rel.name[loc]}
                      </Link>
                    </h3>
                    <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-[var(--fg-muted)]">
                      {rel.shortDescription[loc] || rel.description[loc]}
                    </p>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                      <span className="tabular-nums text-[11px] font-semibold text-[var(--fg-muted)]">
                        {rel.price.displayMode === 'price' && rel.price.amount !== null
                          ? `${rel.price.amount.toFixed(2)} €`
                          : t('quoteOnly')}
                      </span>
                      <Link
                        href={relHref}
                        className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
                      >
                        {t('viewProduct')}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
