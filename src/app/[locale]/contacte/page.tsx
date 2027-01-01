import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import { ContactForm } from '@/components/ContactForm';
import { isConfirmedField, siteConfig } from '@/config/site';
import { Locale } from '@/lib/catalog/schema';
import { buildAlternates } from '@/lib/seo/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  const t = await getTranslations({ locale: loc, namespace: 'contact' });
  return {
    title: `${t('title')} | Ortopèdia Soler`,
    description: t('subtitle'),
    alternates: buildAlternates(loc, {
      ca: '/contacte',
      es: '/contacte',
      en: '/contacte',
      fr: '/contacte',
    }),
  };
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const t = await getTranslations('contact');

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-10 max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl">
          {t('title')}
        </h1>
        <p className="mt-3 text-[var(--fg-muted)]">{t('subtitle')}</p>
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-start gap-3">
              <MapPin className="mt-1 h-5 w-5 text-[var(--accent)]" />
              <div>
                <p className="text-sm font-bold text-[var(--fg)]">{t('addressLabel')}</p>
                <p className="mt-1 text-sm text-[var(--fg-muted)]">
                  {siteConfig.address.street}
                  <br />
                  {siteConfig.address.postalCode} {siteConfig.address.city}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-start gap-3">
              <Phone className="mt-1 h-5 w-5 text-[var(--accent)]" />
              <div>
                <p className="text-sm font-bold text-[var(--fg)]">{t('phoneLabel')}</p>
                <a
                  href={siteConfig.contact.phoneHref}
                  className="mt-1 block text-sm font-semibold text-[var(--accent)] hover:underline"
                >
                  {siteConfig.contact.phoneDisplay}
                </a>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-start gap-3">
              <Mail className="mt-1 h-5 w-5 text-[var(--accent)]" />
              <div>
                <p className="text-sm font-bold text-[var(--fg)]">{t('emailLabel')}</p>
                <a
                  href={`mailto:${siteConfig.contact.email}`}
                  className="mt-1 block text-sm font-semibold text-[var(--accent)] hover:underline"
                >
                  {siteConfig.contact.email}
                </a>
              </div>
            </div>
          </div>

          {isConfirmedField(siteConfig.contact.openingHours) && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="flex items-start gap-3">
                <Clock className="mt-1 h-5 w-5 text-[var(--accent)]" />
                <div>
                  <p className="text-sm font-bold text-[var(--fg)]">{t('hoursLabel')}</p>
                  <p className="mt-1 text-sm text-[var(--fg-muted)]">
                    {siteConfig.contact.openingHours}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />}>
            <ContactForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
