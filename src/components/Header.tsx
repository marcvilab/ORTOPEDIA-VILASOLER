'use client';

import { MapPin, Menu, Phone, ShieldCheck, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { siteConfig } from '@/config/site';
import { resolveMediaUrl } from '@/lib/media-url';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeToggle } from './ThemeToggle';

function normalizeRoutePath(pathname: string | null): string {
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
  const raw = pathname || '/';
  const withoutBase =
    basePath && (raw === basePath || raw.startsWith(`${basePath}/`))
      ? raw.slice(basePath.length) || '/'
      : raw;
  return withoutBase.replace(/\/+$/, '') || '/';
}

export function Header() {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations('nav');
  const ts = useTranslations('services');
  const [open, setOpen] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);

  const normalizedPath = normalizeRoutePath(pathname);

  const links = [
    { href: `/${locale}`, label: t('home'), matchExact: true },
    { href: `/${locale}/cataleg`, label: t('catalog'), alsoPrefix: `/${locale}/producte` },
    { href: `/${locale}/serveis`, label: t('services') },
    { href: `/${locale}/novetats`, label: t('news') },
    { href: `/${locale}/nosaltres`, label: t('about') },
    { href: `/${locale}/contacte`, label: t('contact') },
  ];

  function isLinkActive(link: (typeof links)[number]): { active: boolean; exact: boolean } {
    const target = link.href.replace(/\/+$/, '') || '/';
    const exact = normalizedPath === target;
    if (link.matchExact) {
      return { active: exact, exact };
    }
    const matchesSub =
      normalizedPath.startsWith(`${target}/`) ||
      (link.alsoPrefix ? normalizedPath.startsWith(`${link.alsoPrefix}/`) || normalizedPath === link.alsoPrefix : false);
    return { active: exact || matchesSub, exact };
  }

  useEffect(() => {
    setOpen(false);
  }, [normalizedPath]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleBtnRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-xl focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--accent-fg)] focus:shadow-lg"
      >
        {t('skipToContent')}
      </a>

      {/* Clinical trust micro-bar (desktop only, non-interactive status) */}
      <div className="hidden border-b border-[var(--border)] bg-[var(--surface-muted)]/75 text-xs text-[var(--fg-muted)] lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-1.5">
          <p className="inline-flex items-center gap-1.5 font-medium">
            <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>
              {siteConfig.address.street} · {siteConfig.address.postalCode} {siteConfig.address.city}
            </span>
          </p>
          <p className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>
              {ts('badge')} · {siteConfig.certifications[0]}
            </span>
          </p>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3">
        <Link
          href={`/${locale}`}
          aria-label={siteConfig.brandName}
          className="inline-flex min-h-11 shrink-0 items-center rounded-xl pr-1 transition-opacity hover:opacity-90"
        >
          <img
            src={resolveMediaUrl('/logo-ortopedia-soler.png')}
            alt={siteConfig.brandName}
            width={215}
            height={71}
            className="h-9 w-auto object-contain dark:hidden sm:h-11"
          />
          <img
            src={resolveMediaUrl('/logo-ortopedia-soler-dark.png')}
            alt={siteConfig.brandName}
            width={215}
            height={71}
            className="hidden h-9 w-auto object-contain dark:block sm:h-11"
          />
        </Link>

        <nav aria-label={t('mainAria')} className="hidden items-center gap-1 lg:flex">
          {links.map((l) => {
            const { active, exact } = isLinkActive(l);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={exact ? 'page' : undefined}
                className={`relative inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-3.5 text-sm transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] font-bold text-[var(--accent)] after:absolute after:inset-x-3.5 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-[var(--accent)]'
                    : 'font-semibold text-[var(--fg-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--fg)]'
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <a
            href={siteConfig.contact.phoneHref}
            className="hidden h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] shadow-sm transition hover:bg-[var(--accent-hover)] md:inline-flex tabular-nums"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>{siteConfig.contact.phoneDisplay}</span>
          </a>
          <LanguageSwitcher />
          <ThemeToggle />
          <button
            ref={toggleBtnRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav-drawer"
            aria-label={open ? t('closeMenu') : t('openMenu')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] lg:hidden"
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav-drawer"
          aria-label={t('mobileAria')}
          className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 shadow-lg lg:hidden"
        >
          <ul className="flex flex-col gap-1.5">
            {links.map((l) => {
              const { active, exact } = isLinkActive(l);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    aria-current={exact ? 'page' : undefined}
                    className={`flex min-h-12 items-center justify-between rounded-xl px-4 py-3 text-base transition-colors ${
                      active
                        ? 'border-l-4 border-[var(--accent)] bg-[var(--accent-soft)] font-bold text-[var(--accent)]'
                        : 'font-semibold text-[var(--fg)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <span>{l.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 space-y-2.5 border-t border-[var(--border)] pt-4">
            <a
              href={siteConfig.contact.phoneHref}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] tabular-nums"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>{siteConfig.contact.phoneDisplay}</span>
            </a>
            <p className="flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--fg-muted)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>
                {siteConfig.address.street} · {siteConfig.address.postalCode} {siteConfig.address.city}
              </span>
            </p>
          </div>
        </nav>
      )}
    </header>
  );
}
