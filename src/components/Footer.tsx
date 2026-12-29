'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { siteConfig } from '@/config/site';

export function Footer() {
  const locale = useLocale();
  const t = useTranslations('footer');
  const tc = useTranslations('cookies');

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="text-lg font-bold">{siteConfig.brandName}</p>
          <p className="mt-2 text-sm text-[var(--fg-muted)]">{t('tagline')}</p>
          <p className="mt-4 text-sm text-[var(--fg-muted)]">
            {siteConfig.address.street} · {siteConfig.address.postalCode} {siteConfig.address.city}
          </p>
          <p className="mt-1 text-sm font-semibold">
            <a href={siteConfig.contact.phoneHref} className="hover:text-[var(--accent)]">
              Tel. {siteConfig.contact.phoneDisplay}
            </a>{' '}
            ·{' '}
            <a href={`mailto:${siteConfig.contact.email}`} className="hover:text-[var(--accent)]">
              {siteConfig.contact.email}
            </a>
          </p>
        </div>

        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-[var(--fg-muted)]">
            {t('legalTitle')}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href={`/${locale}/avis-legal`} className="hover:text-[var(--accent)]">
                {t('legal')}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/privacitat`} className="hover:text-[var(--accent)]">
                {t('privacy')}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/cookies`} className="hover:text-[var(--accent)]">
                {t('cookies')}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/accessibilitat`} className="hover:text-[var(--accent)]">
                {t('accessibility')}
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-cookie-settings'))}
                className="text-left text-sm font-semibold text-[var(--accent)] hover:underline"
              >
                {tc('footerLink')}
              </button>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs leading-relaxed text-[var(--fg-muted)]">
          <p className="font-semibold text-[var(--fg)]">{t('healthNotice')}</p>
          <p className="mt-2">
            Reg. Sanitari: {siteConfig.healthRegistryNumber}
          </p>
          <p className="mt-1">
            Dir. Tècnic/a: {siteConfig.technicalDirector}
          </p>
        </div>
      </div>

      <div className="border-t border-[var(--border)] px-4 py-4 text-center text-xs text-[var(--fg-muted)]">
        © {new Date().getFullYear()} {siteConfig.brandName}. {t('rights')}
      </div>
    </footer>
  );
}
