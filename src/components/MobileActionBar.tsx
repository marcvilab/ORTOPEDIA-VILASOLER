'use client';

import { CalendarCheck, Grid2x2, Phone } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { siteConfig } from '@/config/site';

export function MobileActionBar() {
  const locale = useLocale();
  const t = useTranslations('mobileBar');

  return (
    <nav
      aria-label={t('ariaLabel')}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 px-2 py-2 shadow-lg backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-3 gap-1.5">
        <a
          href={siteConfig.contact.phoneHref}
          className="inline-flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl bg-[var(--accent)] px-2 text-[11px] font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          <span>{t('call')}</span>
        </a>
        <Link
          href={`/${locale}/cataleg`}
          className="inline-flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2 text-[11px] font-bold text-[var(--fg)] transition hover:border-[var(--accent)]"
        >
          <Grid2x2 className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>{t('catalog')}</span>
        </Link>
        <Link
          href={`/${locale}/contacte`}
          className="inline-flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2 text-[11px] font-bold text-[var(--fg)] transition hover:border-[var(--accent)]"
        >
          <CalendarCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>{t('appointment')}</span>
        </Link>
      </div>
    </nav>
  );
}
