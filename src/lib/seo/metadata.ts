import type { Metadata } from 'next';
import { LOCALES, Locale } from '@/lib/catalog/schema';
import { getEnv } from '@/lib/env';

export function buildAlternates(
  locale: Locale,
  pathsByLocale: Record<Locale, string>
): Metadata['alternates'] {
  const { NEXT_PUBLIC_SITE_URL } = getEnv();
  const base = NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');

  const languages: Record<string, string> = {};
  for (const loc of LOCALES) {
    languages[loc] = `${base}/${loc}${pathsByLocale[loc]}`;
  }
  languages['x-default'] = `${base}/ca${pathsByLocale.ca}`;

  return {
    canonical: `${base}/${locale}${pathsByLocale[locale]}`,
    languages,
  };
}
