'use client';

import {
  Accessibility,
  Activity,
  ArrowRight,
  Bath,
  BedDouble,
  CalendarCheck,
  FileCheck2,
  Phone,
  Search,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { siteConfig } from '@/config/site';

export function NeedFinder() {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations('needFinder');
  const [query, setQuery] = useState('');

  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/${locale}/cataleg?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push(`/${locale}/cataleg`);
    }
  };

  const needs = [
    {
      id: 'mobility',
      href: `/${locale}/cataleg?cat=cat-2`,
      icon: Accessibility,
      title: t('needMobilityTitle'),
      desc: t('needMobilityDesc'),
    },
    {
      id: 'rest',
      href: `/${locale}/cataleg?cat=cat-3`,
      icon: BedDouble,
      title: t('needRestTitle'),
      desc: t('needRestDesc'),
    },
    {
      id: 'bath',
      href: `/${locale}/cataleg?cat=cat-4`,
      icon: Bath,
      title: t('needBathTitle'),
      desc: t('needBathDesc'),
    },
    {
      id: 'orthoses',
      href: `/${locale}/cataleg?cat=cat-8`,
      icon: ShieldCheck,
      title: t('needOrthosesTitle'),
      desc: t('needOrthosesDesc'),
    },
    {
      id: 'custom',
      href: `/${locale}/serveis`,
      icon: Stethoscope,
      title: t('needCustomTitle'),
      desc: t('needCustomDesc'),
    },
    {
      id: 'sport',
      href: `/${locale}/cataleg?cat=cat-38`,
      icon: Activity,
      title: t('needSportTitle'),
      desc: t('needSportDesc'),
    },
  ];

  return (
    <section
      aria-labelledby="need-finder-title"
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16"
    >
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--brand-amber)]/50 bg-[var(--brand-amber)]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--fg)]">
              <span
                className="h-2 w-2 rounded-full bg-[var(--brand-amber)]"
                aria-hidden="true"
              />
              {t('badge')}
            </span>
            <h2
              id="need-finder-title"
              className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--fg)] sm:text-3xl"
            >
              {t('title')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
              {t('subtitle')}
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            role="search"
            className="flex w-full max-w-md items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-1.5 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20"
          >
            <label htmlFor="home-quick-search" className="sr-only">
              {t('searchLabel')}
            </label>
            <Search
              className="ml-2.5 h-5 w-5 shrink-0 text-[var(--fg-muted)]"
              aria-hidden="true"
            />
            <input
              id="home-quick-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
            >
              <span>{t('searchButton')}</span>
            </button>
          </form>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {needs.map((need) => {
            const Icon = need.icon;
            return (
              <Link
                key={need.id}
                href={need.href}
                className="clinical-card group flex items-start gap-4 rounded-2xl p-5"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] transition-colors group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-fg)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="flex items-center justify-between gap-2 text-base font-bold text-[var(--fg)] group-hover:text-[var(--accent)]">
                    <span>{need.title}</span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-[var(--fg-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--fg-muted)] sm:text-sm">
                    {need.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col justify-between gap-4 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-5 sm:flex-row sm:items-center sm:p-6">
          <p className="text-sm font-bold text-[var(--fg)] sm:text-base">
            {t('ctaTitle')}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/${locale}/contacte`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
            >
              <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('ctaAppointment')}</span>
            </Link>
            <a
              href={siteConfig.contact.phoneHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] tabular-nums"
            >
              <Phone className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>{siteConfig.contact.phoneDisplay}</span>
            </a>
            <Link
              href={`/${locale}/serveis#pao-catsalut`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <FileCheck2 className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>{t('ctaPaoGuide')}</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
