'use client';

import { Menu, Phone, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { siteConfig } from '@/config/site';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeToggle } from './ThemeToggle';

export function Header() {
  const locale = useLocale();
  const t = useTranslations('nav');
  const [open, setOpen] = useState(false);

  const links = [
    { href: `/${locale}`, label: t('home') },
    { href: `/${locale}/cataleg`, label: t('catalog') },
    { href: `/${locale}/serveis`, label: t('services') },
    { href: `/${locale}/nosaltres`, label: t('about') },
    { href: `/${locale}/contacte`, label: t('contact') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-[var(--accent-fg)]"
      >
        {t('skipToContent')}
      </a>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href={`/${locale}`}
          className="flex items-center gap-3 font-bold tracking-tight text-[var(--fg)]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-sm font-extrabold text-[var(--accent-fg)]">
            OS
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-lg">Ortopèdia Soler</span>
            <span className="text-xs font-medium text-[var(--fg-muted)]">Girona · 1970</span>
          </span>
        </Link>

        <nav aria-label="Navegació principal" className="hidden items-center gap-6 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-sm font-semibold text-[var(--fg-muted)] transition hover:text-[var(--accent)]"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={siteConfig.contact.phoneHref}
            className="hidden h-11 items-center gap-2 rounded-xl bg-[var(--accent-soft)] px-3.5 text-sm font-semibold text-[var(--accent)] transition hover:opacity-90 md:inline-flex"
          >
            <Phone className="h-4 w-4" />
            <span>{siteConfig.contact.phoneDisplay}</span>
          </a>
          <LanguageSwitcher />
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          aria-label="Navegació mòbil"
          className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 lg:hidden"
        >
          <ul className="flex flex-col gap-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-3 py-3 text-base font-semibold text-[var(--fg)] hover:bg-[var(--surface-muted)]"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
