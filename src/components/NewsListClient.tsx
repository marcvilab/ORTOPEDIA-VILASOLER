'use client';

import { ArrowRight, Calendar, Clock, Newspaper } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Locale } from '@/lib/catalog/schema';
import { NEWS_CATEGORIES, NewsArticle, NewsCategory, getArticleSlug } from '@/lib/news/schema';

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

export function NewsListClient({ articles }: { articles: NewsArticle[] }) {
  const locale = useLocale() as Locale;
  const t = useTranslations('news');
  const [selectedCategory, setSelectedCategory] = useState<'all' | NewsCategory>('all');

  const availableCategories = useMemo(() => {
    const present = new Set(articles.map((a) => a.category));
    return NEWS_CATEGORIES.filter((c) => present.has(c));
  }, [articles]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'all') return articles;
    return articles.filter((a) => a.category === selectedCategory);
  }, [articles, selectedCategory]);

  const featured =
    selectedCategory === 'all'
      ? filtered.find((a) => a.featured) ?? filtered[0]
      : undefined;
  const rest = featured ? filtered.filter((a) => a.id !== featured.id) : filtered;

  return (
    <div className="space-y-8">
      {/* Category filter pills */}
      <div
        role="group"
        aria-label={t('filterAria')}
        className="flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold transition ${
            selectedCategory === 'all'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
              : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)]'
          }`}
        >
          {t('filterAll')} ({articles.length})
        </button>
        {availableCategories.map((cat) => {
          const count = articles.filter((a) => a.category === cat).length;
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold transition ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                  : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)]'
              }`}
            >
              {t(`categories.${cat}`)} ({count})
            </button>
          );
        })}
      </div>

      {/* Featured article */}
      {featured && (
        <article className="clinical-card group overflow-hidden rounded-3xl border-[var(--accent-border)] p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 uppercase tracking-wider text-[var(--accent)]">
              <Newspaper className="h-3.5 w-3.5" aria-hidden="true" />
              {t('featuredBadge')}
            </span>
            <span className="rounded-full border border-[var(--brand-amber)]/50 bg-[var(--brand-amber)]/10 px-3 py-1 uppercase tracking-wider text-[var(--fg)]">
              {t(`categories.${featured.category}`)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-muted)]">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <time dateTime={featured.publishedAt}>
                {formatDate(featured.publishedAt, locale)}
              </time>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-muted)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('readingTime', { minutes: featured.readingMinutes })}</span>
            </span>
          </div>

          <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-[var(--fg)] group-hover:text-[var(--accent)] sm:text-3xl">
            <Link href={`/${locale}/novetats/${getArticleSlug(featured, locale)}`}>
              {featured.title[locale]}
            </Link>
          </h2>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--fg-muted)]">
            {featured.excerpt[locale]}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-5">
            <div className="flex flex-wrap gap-2">
              {featured.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--fg-muted)]"
                >
                  #{tag}
                </span>
              ))}
            </div>
            <Link
              href={`/${locale}/novetats/${getArticleSlug(featured, locale)}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
            >
              <span>{t('readMore')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </article>
      )}

      {/* Article grid */}
      {rest.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {rest.map((article) => (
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

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-4 text-xs">
                <time
                  dateTime={article.publishedAt}
                  className="font-medium text-[var(--fg-muted)]"
                >
                  {formatDate(article.publishedAt, locale)}
                </time>
                <Link
                  href={`/${locale}/novetats/${getArticleSlug(article, locale)}`}
                  className="inline-flex items-center gap-1 font-bold text-[var(--accent)] transition hover:underline"
                >
                  <span>{t('readMore')}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--fg-muted)]">
          {t('empty')}
        </div>
      )}
    </div>
  );
}
