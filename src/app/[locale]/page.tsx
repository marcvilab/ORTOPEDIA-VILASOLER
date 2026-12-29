import { ArrowRight, Award, HeartHandshake, Hospital, ShieldCheck } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Image from 'next/image';
import Link from 'next/link';
import {
  getCategories,
  getClinicalServices,
  getFeaturedProducts,
} from '@/lib/catalog/repository';
import { Locale } from '@/lib/catalog/schema';
import { resolveMediaUrl } from '@/lib/media-url';

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const t = await getTranslations('home');
  const tc = await getTranslations('catalog');

  const [categories, featured, services] = await Promise.all([
    getCategories(),
    getFeaturedProducts(6),
    getClinicalServices(),
  ]);

  const topCategories = categories.slice(0, 6);

  return (
    <div className="space-y-20 pb-20">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-24">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-4 py-1.5 text-xs font-bold text-[var(--accent)]">
              <ShieldCheck className="h-4 w-4" />
              {t('badge')}
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-[var(--fg)] sm:text-5xl lg:text-6xl">
              {t('heroTitle')}
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[var(--fg-muted)]">
              {t('heroSubtitle')}
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href={`/${loc}/cataleg`}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
              >
                {t('ctaCatalog')}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/${loc}/contacte`}
                className="inline-flex min-h-12 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)]"
              >
                {t('ctaAppointment')}
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6">
              <Award className="h-8 w-8 text-[var(--accent)]" />
              <p className="mt-4 text-lg font-bold text-[var(--fg)]">{t('trust1Title')}</p>
              <p className="mt-2 text-sm text-[var(--fg-muted)]">{t('trust1Desc')}</p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6">
              <Hospital className="h-8 w-8 text-[var(--accent)]" />
              <p className="mt-4 text-lg font-bold text-[var(--fg)]">{t('trust2Title')}</p>
              <p className="mt-2 text-sm text-[var(--fg-muted)]">{t('trust2Desc')}</p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 sm:col-span-2">
              <HeartHandshake className="h-8 w-8 text-[var(--accent)]" />
              <p className="mt-4 text-lg font-bold text-[var(--fg)]">{t('trust3Title')}</p>
              <p className="mt-2 text-sm text-[var(--fg-muted)]">{t('trust3Desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories / Solutions */}
      {topCategories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight text-[var(--fg)]">
                {t('solutionsTitle')}
              </h2>
              <p className="mt-2 text-[var(--fg-muted)]">{t('solutionsSubtitle')}</p>
            </div>
            <Link
              href={`/${loc}/cataleg`}
              className="text-sm font-bold text-[var(--accent)] hover:underline"
            >
              {t('viewAll')} →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {topCategories.map((cat) => (
              <Link
                key={cat.id}
                href={`/${loc}/cataleg?cat=${cat.id}`}
                className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 transition hover:border-[var(--accent)] hover:shadow-md"
              >
                <h3 className="text-lg font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                  {cat.name[loc]}
                </h3>
                <p className="mt-2 line-clamp-2 text-sm text-[var(--fg-muted)]">
                  {cat.description[loc]}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Products */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="text-3xl font-extrabold tracking-tight text-[var(--fg)]">
              {t('featuredTitle')}
            </h2>
            <Link
              href={`/${loc}/cataleg`}
              className="text-sm font-bold text-[var(--accent)] hover:underline"
            >
              {t('viewAll')} →
            </Link>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((prod) => {
              const img = prod.images[0];
              return (
                <article
                  key={prod.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
                >
                  <div className="relative aspect-[4/3] bg-[var(--surface-muted)]">
                    {img && (
                      <Image
                        src={resolveMediaUrl(img.url)}
                        alt={img.alt[loc]}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-contain p-4"
                      />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-lg font-bold text-[var(--fg)]">{prod.name[loc]}</h3>
                    <p className="mt-2 line-clamp-2 flex-1 text-sm text-[var(--fg-muted)]">
                      {prod.shortDescription[loc] || prod.description[loc]}
                    </p>
                    <Link
                      href={`/${loc}/producte/${prod.slugs[loc]}`}
                      className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] px-4 text-sm font-bold text-[var(--accent)] transition hover:opacity-90"
                    >
                      {tc('viewProduct')}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Clinical Services Preview */}
      {services.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 sm:p-12">
            <h2 className="text-3xl font-extrabold tracking-tight text-[var(--fg)]">
              {t('servicesTitle')}
            </h2>
            <p className="mt-2 max-w-2xl text-[var(--fg-muted)]">{t('servicesSubtitle')}</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {services.slice(0, 6).map((svc) => (
                <Link
                  key={svc.id}
                  href={`/${loc}/serveis`}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 transition hover:border-[var(--accent)]"
                >
                  <h3 className="font-bold text-[var(--fg)]">{svc.title[loc]}</h3>
                  <p className="mt-2 line-clamp-3 text-sm text-[var(--fg-muted)]">
                    {svc.summary[loc]}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
