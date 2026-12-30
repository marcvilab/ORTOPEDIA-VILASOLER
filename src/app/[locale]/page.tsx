import {
  Activity,
  ArrowRight,
  Award,
  Building2,
  Cpu,
  Footprints,
  HeartHandshake,
  HeartPulse,
  Hospital,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import Link from 'next/link';
import { FaqSection } from '@/components/FaqSection';
import { LatestNewsSection } from '@/components/LatestNewsSection';
import { NeedFinder } from '@/components/NeedFinder';
import { siteConfig } from '@/config/site';
import {
  getActiveProducts,
  getCategories,
  getClinicalServices,
  getFeaturedProducts,
} from '@/lib/catalog/repository';
import { Category, Locale, Product, ProductImage } from '@/lib/catalog/schema';
import { resolveMediaUrl } from '@/lib/media-url';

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

function getBestImage(prod: Product): ProductImage | undefined {
  if (prod.images.length === 0) return undefined;
  return [...prod.images].sort((a, b) => b.width * b.height - a.width * a.height)[0];
}

function getServiceIcon(serviceId: string) {
  switch (serviceId) {
    case 'svc-6':
      return Cpu;
    case 'svc-7':
      return ShieldCheck;
    case 'svc-10':
      return Footprints;
    case 'svc-8':
      return HeartPulse;
    case 'svc-9':
      return Activity;
    default:
      return Sparkles;
  }
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const [t, tc, ts] = await Promise.all([
    getTranslations('home'),
    getTranslations('catalog'),
    getTranslations('services'),
  ]);

  const [categories, allProducts, featured, services] = await Promise.all([
    getCategories(),
    getActiveProducts(),
    getFeaturedProducts(6),
    getClinicalServices(),
  ]);

  const categoriesById = new Map<string, Category>(categories.map((c) => [c.id, c]));
  const childrenMap = new Map<string, string[]>();
  for (const cat of categories) {
    const parentId = cat.parentId ?? FALLBACK_PARENT_MAP[cat.id] ?? null;
    if (parentId) {
      const list = childrenMap.get(parentId) ?? [];
      list.push(cat.id);
      childrenMap.set(parentId, list);
    }
  }

  const expandedCategorySet = new Map<string, Set<string>>();
  const collectDescendantIds = (catId: string, acc: Set<string>) => {
    if (acc.has(catId)) return;
    acc.add(catId);
    for (const childId of childrenMap.get(catId) ?? []) {
      collectDescendantIds(childId, acc);
    }
  };
  for (const cat of categories) {
    const idSet = new Set<string>();
    collectDescendantIds(cat.id, idSet);
    expandedCategorySet.set(cat.id, idSet);
  }

  const categoryCards = categories
    .map((cat) => {
      const effectiveParentId = cat.parentId ?? FALLBACK_PARENT_MAP[cat.id] ?? null;
      const targetIds = expandedCategorySet.get(cat.id) ?? new Set([cat.id]);
      const matching = allProducts.filter(
        (p) =>
          targetIds.has(p.categoryId) ||
          p.subcategoryIds.some((subId) => targetIds.has(subId))
      );
      const repProduct = matching.find((p) => p.images.length > 0);
      const repImage = repProduct ? getBestImage(repProduct) : undefined;
      return {
        category: cat,
        count: matching.length,
        repImage,
        isParent: effectiveParentId === null,
      };
    })
    .filter((entry) => entry.count > 0 && entry.repImage !== undefined);

  const parentCards = categoryCards.filter((entry) => entry.isParent);
  const topCategories = (
    parentCards.length >= 6
      ? parentCards
      : [...categoryCards].sort((a, b) => b.count - a.count)
  ).slice(0, 6);

  const clinicalServices = services.filter((svc) => svc.id !== 'svc-11').slice(0, 5);
  const heroShowcase = featured.filter((p) => p.images.length > 0).slice(0, 3);
  const heroPrimary = heroShowcase[0];
  const heroSecondary = heroShowcase.slice(1, 3);
  const yearsInService = Math.max(50, new Date().getFullYear() - siteConfig.foundedYear);
  const populatedCategoriesCount = categoryCards.length;

  return (
    <div className="space-y-20 pb-20">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2.5 border-l-4 border-[var(--accent)] pl-3 text-xs font-extrabold uppercase tracking-wider text-[var(--accent)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('badge')}</span>
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[var(--fg)] sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
              {t('heroTitle')}
            </h1>

            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--fg-muted)]">
              {t('heroSubtitle')}
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                href={`/${loc}/cataleg`}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] shadow-sm transition hover:bg-[var(--accent-hover)]"
              >
                <span>{t('ctaCatalog')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href={`/${loc}/contacte`}
                className="inline-flex min-h-12 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
              >
                {t('ctaAppointment')}
              </Link>
            </div>

            {/* Real catalog & clinical telemetry strip */}
            <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-[var(--border)] pt-8 sm:grid-cols-4">
              <div>
                <dt className="text-xs font-semibold text-[var(--fg-muted)]">
                  {t('statProductsLabel')}
                </dt>
                <dd className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--fg)] tabular-nums sm:text-3xl">
                  {allProducts.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--fg-muted)]">
                  {t('statCategoriesLabel')}
                </dt>
                <dd className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--fg)] tabular-nums sm:text-3xl">
                  {populatedCategoriesCount}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--fg-muted)]">
                  {t('statYearsLabel')}
                </dt>
                <dd className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--accent)] tabular-nums sm:text-3xl">
                  +{yearsInService}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--fg-muted)]">
                  {t('statServicesLabel')}
                </dt>
                <dd className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--fg)] tabular-nums sm:text-3xl">
                  {clinicalServices.length}
                </dd>
              </div>
            </dl>
          </div>

          {/* Right: Curated clinical product visual showcase */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--fg-muted)]">
                  {t('heroShowcaseLabel')}
                </span>
                <span className="text-xs font-bold text-[var(--accent)]">
                  Otto Bock · CAD-CAM
                </span>
              </div>

              {heroPrimary && (() => {
                const primaryImg = getBestImage(heroPrimary);
                const primaryCat = categoriesById.get(heroPrimary.categoryId);
                return (
                  <Link
                    href={`/${loc}/producte/${heroPrimary.slugs[loc]}`}
                    className="clinical-card group block overflow-hidden rounded-2xl p-4"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-white">
                      {primaryImg && (
                        <Image
                          src={resolveMediaUrl(primaryImg.url)}
                          alt={primaryImg.alt[loc] || heroPrimary.name[loc]}
                          fill
                          priority
                          sizes="(max-width: 1024px) 100vw, 40vw"
                          className="object-contain p-3 transition duration-300 group-hover:scale-105"
                          placeholder={primaryImg.blurDataURL ? 'blur' : 'empty'}
                          blurDataURL={primaryImg.blurDataURL}
                        />
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        {primaryCat && (
                          <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                            {formatCategoryName(primaryCat.name[loc])}
                          </p>
                        )}
                        <p className="truncate text-base font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                          {heroPrimary.name[loc]}
                        </p>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                );
              })()}

              {heroSecondary.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {heroSecondary.map((prod) => {
                    const img = getBestImage(prod);
                    return (
                      <Link
                        key={prod.id}
                        href={`/${loc}/producte/${prod.slugs[loc]}`}
                        className="clinical-card group flex flex-col overflow-hidden rounded-2xl p-3"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-white">
                          {img && (
                            <Image
                              src={resolveMediaUrl(img.url)}
                              alt={img.alt[loc] || prod.name[loc]}
                              fill
                              sizes="(max-width: 1024px) 45vw, 20vw"
                              className="object-contain p-2 transition duration-300 group-hover:scale-105"
                              placeholder={img.blurDataURL ? 'blur' : 'empty'}
                              blurDataURL={img.blurDataURL}
                            />
                          )}
                        </div>
                        <p className="mt-2.5 truncate text-sm font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                          {prod.name[loc]}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive need-based quick finder & search */}
      <NeedFinder />

      {/* Categories / Solutions */}
      {topCategories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight text-[var(--fg)]">
                {t('solutionsTitle')}
              </h2>
              <p className="mt-2 max-w-2xl text-[var(--fg-muted)]">{t('solutionsSubtitle')}</p>
            </div>
            <Link
              href={`/${loc}/cataleg`}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {topCategories.map(({ category, count, repImage }) => {
              const catName = formatCategoryName(category.name[loc]);
              const catDesc = category.description[loc];
              const hasDistinctDesc =
                catDesc.trim().length > 0 &&
                catDesc.trim().toLowerCase() !== catName.trim().toLowerCase();

              return (
                <Link
                  key={category.id}
                  href={`/${loc}/cataleg?cat=${category.id}`}
                  className="clinical-card group flex items-center gap-4 rounded-2xl p-4 sm:p-5"
                >
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-white">
                    {repImage && (
                      <Image
                        src={resolveMediaUrl(repImage.url)}
                        alt={catName}
                        fill
                        sizes="80px"
                        className="object-contain p-1.5 transition duration-300 group-hover:scale-105"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                      {catName}
                    </h3>
                    {hasDistinctDesc && (
                      <p className="mt-1 line-clamp-1 text-xs text-[var(--fg-muted)]">{catDesc}</p>
                    )}
                    <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] tabular-nums">
                      <span>{t('productsCount', { count })}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured Products */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight text-[var(--fg)]">
                {t('featuredTitle')}
              </h2>
              <p className="mt-2 max-w-2xl text-[var(--fg-muted)]">{t('featuredSubtitle')}</p>
            </div>
            <Link
              href={`/${loc}/cataleg`}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[var(--accent)] hover:underline"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((prod) => {
              const img = getBestImage(prod);
              const cat = categoriesById.get(prod.categoryId);
              return (
                <article
                  key={prod.id}
                  className="clinical-card group flex flex-col overflow-hidden rounded-2xl"
                >
                  <div className="relative aspect-[4/3] border-b border-[var(--border)] bg-white">
                    {img && (
                      <Image
                        src={resolveMediaUrl(img.url)}
                        alt={img.alt[loc] || prod.name[loc]}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-contain p-5 transition duration-300 group-hover:scale-105"
                        placeholder={img.blurDataURL ? 'blur' : 'empty'}
                        blurDataURL={img.blurDataURL}
                      />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      {cat && (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent)]">
                          {formatCategoryName(cat.name[loc])}
                        </span>
                      )}
                      {prod.brand && (
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                          {prod.brand}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2.5 text-lg font-bold text-[var(--fg)]">{prod.name[loc]}</h3>
                    <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-[var(--fg-muted)]">
                      {prod.shortDescription[loc] || prod.description[loc]}
                    </p>
                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                      <span className="text-xs font-semibold text-[var(--fg-muted)]">
                        {prod.price.displayMode === 'price' && prod.price.amount !== null
                          ? `${prod.price.amount.toFixed(2)} €`
                          : tc('quoteOnly')}
                      </span>
                      <Link
                        href={`/${loc}/producte/${prod.slugs[loc]}`}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
                      >
                        <span>{tc('viewProduct')}</span>
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Clinical Services Preview */}
      {clinicalServices.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10 lg:p-12">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight text-[var(--fg)]">
                  {t('servicesTitle')}
                </h2>
                <p className="mt-2 max-w-2xl leading-relaxed text-[var(--fg-muted)]">
                  {t('servicesSubtitle')}
                </p>
              </div>
              <Link
                href={`/${loc}/serveis`}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <span>{t('servicesCta')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {clinicalServices.map((svc) => {
                const Icon = getServiceIcon(svc.id);
                const summary = svc.summary[loc] || svc.summary.ca || svc.summary.es;
                return (
                  <Link
                    key={svc.id}
                    href={`/${loc}/serveis#${svc.id}`}
                    className="clinical-card group flex flex-col justify-between rounded-2xl bg-[var(--bg)] p-6"
                  >
                    <div>
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 text-lg font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                        {svc.title[loc]}
                      </h3>
                      {summary && (
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--fg-muted)]">
                          {summary}
                        </p>
                      )}
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)]">
                      <span>{t('servicesCta')}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                );
              })}

              <Link
                href={`/${loc}/serveis#visites-domicili`}
                className="clinical-card group flex flex-col justify-between rounded-2xl bg-[var(--bg)] p-6"
              >
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                    {ts('homeVisitsTitle')}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--fg-muted)]">
                    {ts('homeVisitsDesc')}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)]">
                  <span>{t('servicesCta')}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* E-E-A-T Trust Pillars */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-extrabold tracking-tight text-[var(--fg)]">
            {t('trustTitle')}
          </h2>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <Link
            href={`/${loc}/nosaltres`}
            className="clinical-card group rounded-2xl p-6 sm:p-7"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Award className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-5 text-lg font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
              {t('trust1Title')}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
              {t('trust1Desc')}
            </p>
          </Link>

          <Link
            href={`/${loc}/serveis`}
            className="clinical-card group rounded-2xl p-6 sm:p-7"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Hospital className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-5 text-lg font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
              {t('trust2Title')}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
              {t('trust2Desc')}
            </p>
          </Link>

          <Link
            href={`/${loc}/nosaltres#rsc`}
            className="clinical-card group rounded-2xl p-6 sm:p-7"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <HeartHandshake className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-5 text-lg font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
              {t('trust3Title')}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
              {t('trust3Desc')}
            </p>
          </Link>
        </div>

        {/* Clinic Consultation CTA */}
        <div className="mt-10 flex flex-col justify-between gap-6 rounded-3xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-6 sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight text-[var(--fg)] sm:text-3xl">
              {t('clinicCtaTitle')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
              {t('clinicCtaSubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/${loc}/contacte`}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] shadow-sm transition hover:bg-[var(--accent-hover)]"
            >
              <span>{t('ctaAppointment')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href={siteConfig.contact.phoneHref}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] tabular-nums"
            >
              <Phone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{siteConfig.contact.phoneDisplay}</span>
            </a>
          </div>
        </div>
      </section>

      {/* Latest weekly orthopedic sector news */}
      <LatestNewsSection locale={loc} />

      {/* Clinical FAQ accordion with FAQPage JSON-LD */}
      <FaqSection />
    </div>
  );
}
