'use client';

import { CheckCircle2, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { siteConfig } from '@/config/site';
import { resolveMediaUrl } from '@/lib/media-url';

function hasRealValue(val: string | undefined): val is string {
  return Boolean(val && !val.trim().toUpperCase().startsWith('TBD'));
}

export function Footer() {
  const locale = useLocale();
  const t = useTranslations('footer');
  const tn = useTranslations('nav');
  const tc = useTranslations('cookies');

  const navLinks = [
    { href: `/${locale}`, label: tn('home') },
    { href: `/${locale}/cataleg`, label: tn('catalog') },
    { href: `/${locale}/serveis`, label: tn('services') },
    { href: `/${locale}/novetats`, label: tn('news') },
    { href: `/${locale}/nosaltres`, label: tn('about') },
    { href: `/${locale}/contacte`, label: tn('contact') },
  ];

  const legalLinks = [
    { href: `/${locale}/avis-legal`, label: t('legal') },
    { href: `/${locale}/privacitat`, label: t('privacy') },
    { href: `/${locale}/cookies`, label: t('cookies') },
    { href: `/${locale}/accessibilitat`, label: t('accessibility') },
  ];

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-12">
        {/* Brand & direct clinic contact */}
        <div className="lg:col-span-4">
          <Link
            href={`/${locale}`}
            aria-label={siteConfig.brandName}
            className="inline-flex min-h-11 items-center transition-opacity hover:opacity-90"
          >
            <img
              src={resolveMediaUrl('/logo-ortopedia-soler.png')}
              alt={siteConfig.brandName}
              width={215}
              height={71}
              className="h-11 w-auto object-contain dark:hidden"
            />
            <img
              src={resolveMediaUrl('/logo-ortopedia-soler-dark.png')}
              alt={siteConfig.brandName}
              width={215}
              height={71}
              className="hidden h-11 w-auto object-contain dark:block"
            />
          </Link>

          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--fg-muted)]">
            {t('tagline')}
          </p>

          <div className="mt-5 space-y-1 text-sm text-[var(--fg-muted)]">
            <p className="flex items-start gap-2.5 py-1.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>
                {siteConfig.address.street} · {siteConfig.address.postalCode} {siteConfig.address.city}
              </span>
            </p>
            <p>
              <a
                href={siteConfig.contact.phoneHref}
                className="inline-flex min-h-11 items-center gap-2.5 font-bold text-[var(--fg)] transition hover:text-[var(--accent)] tabular-nums"
              >
                <Phone className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>
                  {t('phonePrefix')} {siteConfig.contact.phoneDisplay}
                </span>
              </a>
            </p>
            <p>
              <a
                href={`mailto:${siteConfig.contact.email}`}
                className="inline-flex min-h-11 items-center gap-2.5 font-semibold text-[var(--fg)] transition hover:text-[var(--accent)]"
              >
                <Mail className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>{siteConfig.contact.email}</span>
              </a>
            </p>
            {hasRealValue(siteConfig.contact.openingHours) && (
              <p className="pt-1 text-xs text-[var(--fg-muted)]">
                {siteConfig.contact.openingHours}
              </p>
            )}
          </div>
        </div>

        {/* Navigation column */}
        <div className="lg:col-span-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--fg-muted)]">
            {t('exploreTitle')}
          </p>
          <ul className="mt-3 flex flex-col">
            {navLinks.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--fg-muted)] transition hover:text-[var(--accent)]"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Legal & privacy column */}
        <div className="lg:col-span-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--fg-muted)]">
            {t('legalTitle')}
          </p>
          <ul className="mt-3 flex flex-col">
            {legalLinks.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--fg-muted)] transition hover:text-[var(--accent)]"
                >
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-cookie-settings'))}
                className="inline-flex min-h-11 items-center text-left text-sm font-semibold text-[var(--accent)] hover:underline"
              >
                {tc('footerLink')}
              </button>
            </li>
          </ul>
        </div>

        {/* Certifications & health notice */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 text-xs leading-relaxed text-[var(--fg-muted)] lg:col-span-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--fg)]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>{t('certificationsTitle')}</span>
          </div>

          <ul className="mt-3 space-y-2">
            {siteConfig.certifications.map((cert) => (
              <li key={cert} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span className="font-medium text-[var(--fg)]">{cert}</span>
              </li>
            ))}
          </ul>

          <p className="mt-4 border-t border-[var(--border)] pt-3 text-xs leading-relaxed text-[var(--fg-muted)]">
            {t('healthNotice')}
          </p>

          {hasRealValue(siteConfig.healthRegistryNumber) && (
            <p className="mt-2 font-medium text-[var(--fg)]">
              {siteConfig.healthRegistryNumber}
            </p>
          )}
          {hasRealValue(siteConfig.technicalDirector) && (
            <p className="mt-1 font-medium text-[var(--fg)]">
              {siteConfig.technicalDirector}
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-[var(--border)] bg-[var(--bg)]/60 px-4 py-4 text-center text-xs text-[var(--fg-muted)]">
        © {new Date().getFullYear()} {siteConfig.brandName} · {siteConfig.address.city}. {t('rights')}
      </div>
    </footer>
  );
}
