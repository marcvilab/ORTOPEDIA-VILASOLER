import { CheckCircle2 } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { siteConfig } from '@/config/site';
import { Locale } from '@/lib/catalog/schema';
import { buildAlternates } from '@/lib/seo/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  const t = await getTranslations({ locale: loc, namespace: 'nav' });
  return {
    title: `${t('about')} | Ortopèdia Soler`,
    alternates: buildAlternates(loc, {
      ca: '/nosaltres',
      es: '/nosaltres',
      en: '/nosaltres',
      fr: '/nosaltres',
    }),
  };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const t = await getTranslations('home');

  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-12 sm:px-6">
      <div>
        <span className="inline-block rounded-full bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-bold text-[var(--accent)]">
          {t('badge')}
        </span>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl">
          Ortopèdia Soler · Girona
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-[var(--fg-muted)]">
          {t('trust1Desc')} {t('trust2Desc')}
        </p>
      </div>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <h2 className="text-xl font-bold text-[var(--fg)]">Certificacions i acreditacions</h2>
        <ul className="mt-4 space-y-3">
          {siteConfig.certifications.map((cert) => (
            <li key={cert} className="flex items-start gap-3 text-sm text-[var(--fg-muted)]">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
              <span>{cert}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
