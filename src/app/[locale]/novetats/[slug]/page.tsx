import { ArrowLeft, ArrowRight, Calendar, Clock, ExternalLink, Grid2x2, Phone, Stethoscope, User } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { siteConfig } from '@/config/site';
import { getCategories, getClinicalServices } from '@/lib/catalog/repository';
import { LOCALES, Locale } from '@/lib/catalog/schema';
import { getAllArticles, getArticleBySlug } from '@/lib/news/repository';
import { getArticleSlug } from '@/lib/news/schema';
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/jsonld';
import { buildAlternates, formatLocalizedUrl, resolveSiteBaseUrl } from '@/lib/seo/metadata';

function formatDate(isoDate: string, locale: string): string {
  const map: Record<string, string> = {
    ca: 'ca-ES',
    es: 'es-ES',
    en: 'en-GB',
    fr: 'fr-FR',
  };
  try {
    return new Intl.DateTimeFormat(map[locale] || 'ca-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(`${isoDate}T00:00:00`));
  } catch {
    return isoDate;
  }
}

export async function generateStaticParams() {
  const articles = await getAllArticles();
  const params: Array<{ locale: string; slug: string }> = [];
  for (const locale of LOCALES) {
    for (const article of articles) {
      params.push({ locale, slug: getArticleSlug(article, locale) });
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
  const article = await getArticleBySlug(loc, slug);
  if (!article) return {};

  return {
    title: `${article.title[loc]} | Ortopèdia Soler`,
    description: article.excerpt[loc],
    alternates: buildAlternates(loc, {
      ca: `/novetats/${article.slugs.ca}`,
      es: `/novetats/${article.slugs.es}`,
      en: `/novetats/${article.slugs.en}`,
      fr: `/novetats/${article.slugs.fr}`,
    }),
  };
}

export default async function NewsArticlePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const [t, tn, article, allArticles, allServices, allCategories] = await Promise.all([
    getTranslations('news'),
    getTranslations('nav'),
    getArticleBySlug(loc, slug),
    getAllArticles(),
    getClinicalServices(),
    getCategories(),
  ]);

  if (!article) {
    notFound();
  }

  const relatedServices = allServices.filter((svc) =>
    article.relatedServiceIds.includes(svc.id)
  );
  const relatedCategories = allCategories.filter((cat) =>
    article.relatedCategoryIds.includes(cat.id)
  );
  const related = allArticles.filter((a) => a.id !== article.id).slice(0, 2);
  const baseUrl = resolveSiteBaseUrl();
  const articleJsonLd = buildArticleJsonLd({
    baseUrl,
    locale: loc,
    slug: getArticleSlug(article, loc),
    title: article.title[loc],
    description: article.excerpt[loc],
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    author: article.author,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: tn('home'), url: formatLocalizedUrl(baseUrl, loc, '') },
    { name: t('title'), url: formatLocalizedUrl(baseUrl, loc, '/novetats') },
    {
      name: article.title[loc],
      url: formatLocalizedUrl(baseUrl, loc, `/novetats/${getArticleSlug(article, loc)}`),
    },
  ]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--fg-muted)]">
        <Link href={`/${loc}`} className="hover:text-[var(--accent)]">
          {tn('home')}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/${loc}/novetats`} className="hover:text-[var(--accent)]">
          {t('title')}
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-bold text-[var(--fg)] line-clamp-1">
          {article.title[loc]}
        </span>
      </nav>

      <article className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 uppercase tracking-wider text-[var(--accent)]">
            {t(`categories.${article.category}`)}
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-muted)]">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <time dateTime={article.publishedAt}>
              {formatDate(article.publishedAt, loc)}
            </time>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-muted)]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('readingTime', { minutes: article.readingMinutes })}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-muted)]">
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{article.author}</span>
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl">
          {article.title[loc]}
        </h1>

        <p className="mt-4 text-lg font-medium leading-relaxed text-[var(--fg-muted)]">
          {article.excerpt[loc]}
        </p>

        <div className="mt-8 space-y-5 border-t border-[var(--border)] pt-8 text-base leading-relaxed text-[var(--fg)]">
          {article.body[loc].map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>

        {article.tags.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2 border-t border-[var(--border)] pt-6">
            {article.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-lg bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--fg-muted)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {article.sources.length > 0 && (
          <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 text-sm">
            <p className="font-bold text-[var(--fg)]">{t('sourcesTitle')}</p>
            <ul className="mt-2 space-y-1.5">
              {article.sources.map((src) => (
                <li key={src.url}>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] hover:underline"
                  >
                    <span>{src.label}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>

      {(relatedServices.length > 0 || relatedCategories.length > 0) && (
        <section
          aria-labelledby="related-solutions-title"
          className="mt-8 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
        >
          <h2 id="related-solutions-title" className="text-lg font-extrabold text-[var(--fg)]">
            {t('relatedSolutionsTitle')}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {relatedServices.map((svc) => (
              <Link
                key={svc.id}
                href={`/${loc}/serveis#${svc.id}`}
                className="clinical-card group flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg)] p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Stethoscope className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                      {t('serviceLinkLabel')}
                    </span>
                    <span className="block truncate text-sm font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                      {svc.title[loc]}
                    </span>
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-[var(--fg-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                  aria-hidden="true"
                />
              </Link>
            ))}
            {relatedCategories.map((cat) => (
              <Link
                key={cat.id}
                href={`/${loc}/cataleg?cat=${cat.id}`}
                className="clinical-card group flex items-center justify-between gap-3 rounded-2xl bg-[var(--bg)] p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Grid2x2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                      {t('categoryLinkLabel')}
                    </span>
                    <span className="block truncate text-sm font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                      {cat.name[loc]}
                    </span>
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-[var(--fg-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8 flex flex-col justify-between gap-5 rounded-3xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="max-w-xl">
          <h2 className="text-lg font-extrabold text-[var(--fg)] sm:text-xl">
            {t('ctaClinicalTitle')}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">
            {t('ctaClinicalSubtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/${loc}/contacte?product=${encodeURIComponent(article.title[loc])}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
          >
            <span>{t('askSpecialist')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href={siteConfig.contact.phoneHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] tabular-nums"
          >
            <Phone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{siteConfig.contact.phoneDisplay}</span>
          </a>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          href={`/${loc}/novetats`}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t('backToList')}</span>
        </Link>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-news-title" className="mt-12">
          <h2 id="related-news-title" className="text-xl font-extrabold text-[var(--fg)]">
            {t('relatedTitle')}
          </h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {related.map((item) => (
              <Link
                key={item.id}
                href={`/${loc}/novetats/${getArticleSlug(item, loc)}`}
                className="clinical-card group rounded-2xl p-5"
              >
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                  {t(`categories.${item.category}`)}
                </span>
                <h3 className="mt-2 text-base font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                  {item.title[loc]}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-muted)] line-clamp-2">
                  {item.excerpt[loc]}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
