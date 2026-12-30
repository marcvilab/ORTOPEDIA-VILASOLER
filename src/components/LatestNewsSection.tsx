import { ArrowRight, Calendar, Clock, Newspaper } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { Locale } from '@/lib/catalog/schema';
import { getLatestArticles } from '@/lib/news/repository';
import { getArticleSlug } from '@/lib/news/schema';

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
      month: 'short',
      year: 'numeric',
    }).format(new Date(`${isoDate}T00:00:00`));
  } catch {
    return isoDate;
  }
}

export async function LatestNewsSection({ locale }: { locale: Locale }) {
  const [t, articles] = await Promise.all([
    getTranslations({ locale, namespace: 'news' }),
    getLatestArticles(3),
  ]);

  if (articles.length === 0) return null;

  return (
    <section
      aria-labelledby="latest-news-title"
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
            {t('homeBadge')}
          </span>
          <h2
            id="latest-news-title"
            className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--fg)] sm:text-3xl"
          >
            {t('homeTitle')}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
            {t('homeSubtitle')}
          </p>
        </div>

        <Link
          href={`/${locale}/novetats`}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
        >
          <span>{t('viewAll')}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <article
            key={article.id}
            className="clinical-card group flex flex-col rounded-2xl p-6"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 uppercase tracking-wider text-[var(--accent)]">
                {t(`categories.${article.category}`)}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-[var(--fg-muted)]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('readingTime', { minutes: article.readingMinutes })}</span>
              </span>
            </div>

            <h3 className="mt-4 text-lg font-extrabold leading-snug text-[var(--fg)] group-hover:text-[var(--accent)]">
              <Link href={`/${locale}/novetats/${getArticleSlug(article, locale)}`}>
                {article.title[locale]}
              </Link>
            </h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--fg-muted)]">
              {article.excerpt[locale]}
            </p>

            <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-muted)]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <time dateTime={article.publishedAt}>
                  {formatDate(article.publishedAt, locale)}
                </time>
              </span>
              <Link
                href={`/${locale}/novetats/${getArticleSlug(article, locale)}`}
                className="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline"
              >
                <span>{t('readMore')}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
