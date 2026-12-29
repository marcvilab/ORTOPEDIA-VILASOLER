import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getClinicalServices } from '@/lib/catalog/repository';
import { Locale } from '@/lib/catalog/schema';
import { buildAlternates } from '@/lib/seo/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  const t = await getTranslations({ locale: loc, namespace: 'services' });
  return {
    title: `${t('title')} | Ortopèdia Soler`,
    description: t('subtitle'),
    alternates: buildAlternates(loc, {
      ca: '/serveis',
      es: '/serveis',
      en: '/serveis',
      fr: '/serveis',
    }),
  };
}

export default async function ServicesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const t = await getTranslations('services');
  const services = await getClinicalServices();

  return (
    <div className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl">
          {t('title')}
        </h1>
        <p className="mt-3 text-lg text-[var(--fg-muted)]">{t('subtitle')}</p>
      </div>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <h2 className="text-xl font-bold text-[var(--fg)]">{t('processTitle')}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[t('step1'), t('step2'), t('step3'), t('step4')].map((step) => (
            <div
              key={step}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-sm font-bold text-[var(--fg)]"
            >
              {step}
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {services.map((svc) => (
          <article
            key={svc.id}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
          >
            <h2 className="text-xl font-bold text-[var(--fg)]">{svc.title[loc]}</h2>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[var(--fg-muted)]">
              {svc.body[loc]}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
