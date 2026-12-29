'use client';

import { Globe } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { LOCALES, Locale } from '@/lib/catalog/schema';

const LABELS: Record<Locale, string> = {
  ca: 'CA',
  es: 'ES',
  en: 'EN',
  fr: 'FR',
};

export function LanguageSwitcher() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations('lang');

  function handleChange(nextLocale: Locale) {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
    const stripBase = (p: string) =>
      basePath && p.startsWith(`${basePath}/`) ? p.slice(basePath.length) : p;

    const altLink = document.querySelector<HTMLLinkElement>(
      `link[rel="alternate"][hreflang="${nextLocale}"]`
    );
    if (altLink?.href) {
      try {
        const parsed = new URL(altLink.href);
        router.push(`${stripBase(parsed.pathname)}${window.location.search}`);
        return;
      } catch {
        // Fallback to prefix swap below
      }
    }
    const cleanPath = stripBase(pathname);
    const segments = cleanPath.split('/');
    if (segments.length > 1 && LOCALES.includes(segments[1] as Locale)) {
      segments[1] = nextLocale;
    } else {
      segments.splice(1, 0, nextLocale);
    }
    router.push(`${segments.join('/') || `/${nextLocale}`}${window.location.search}`);
  }

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
      <Globe className="ml-2 h-4 w-4 text-[var(--fg-muted)]" aria-hidden="true" />
      <label htmlFor="lang-select" className="sr-only">
        {t('label')}
      </label>
      <select
        id="lang-select"
        value={locale}
        onChange={(e) => handleChange(e.target.value as Locale)}
        className="h-9 cursor-pointer rounded-lg bg-transparent px-2 text-sm font-semibold text-[var(--fg)] focus:outline-none"
      >
        {LOCALES.map((loc) => (
          <option key={loc} value={loc} className="bg-[var(--surface)] text-[var(--fg)]">
            {LABELS[loc]} · {t(loc)}
          </option>
        ))}
      </select>
    </div>
  );
}
