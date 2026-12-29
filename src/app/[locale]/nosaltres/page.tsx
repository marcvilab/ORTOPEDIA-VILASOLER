import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronRight,
  HeartHandshake,
  Hospital,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Link from 'next/link';
import { siteConfig } from '@/config/site';
import { Locale } from '@/lib/catalog/schema';
import { buildBreadcrumbJsonLd } from '@/lib/seo/jsonld';
import { buildAlternates, formatLocalizedUrl, resolveSiteBaseUrl } from '@/lib/seo/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  const t = await getTranslations({ locale: loc, namespace: 'about' });
  return {
    title: `${t('title')} | Ortopèdia Soler`,
    description: t('subtitle'),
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

  const [t, th, tn] = await Promise.all([
    getTranslations('about'),
    getTranslations('home'),
    getTranslations('nav'),
  ]);

  const baseUrl = resolveSiteBaseUrl();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: tn('home'), url: formatLocalizedUrl(baseUrl, loc, '') },
    { name: tn('about'), url: formatLocalizedUrl(baseUrl, loc, '/nosaltres') },
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      {/* Header */}
      <header className="max-w-3xl">
        <nav
          aria-label="Breadcrumb"
          className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-muted)]"
        >
          <Link
            href={`/${loc}`}
            className="inline-flex min-h-11 items-center font-medium hover:text-[var(--accent)]"
          >
            {tn('home')}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span aria-current="page" className="font-semibold text-[var(--fg)]">
            {tn('about')}
          </span>
        </nav>

        <div className="inline-flex items-center gap-2 border-l-4 border-[var(--accent)] pl-3 text-xs font-extrabold uppercase tracking-wider text-[var(--accent)]">
          <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{th('badge')}</span>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl lg:text-5xl">
          {t('title')}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-[var(--fg-muted)]">{t('subtitle')}</p>
      </header>

      {/* 3 Pillars summary */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <Award className="h-7 w-7 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-bold text-[var(--fg)]">{th('trust1Title')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
            {th('trust1Desc')}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <Hospital className="h-7 w-7 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-bold text-[var(--fg)]">{th('trust2Title')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
            {th('trust2Desc')}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <HeartHandshake className="h-7 w-7 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-bold text-[var(--fg)]">{th('trust3Title')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
            {th('trust3Desc')}
          </p>
        </div>
      </section>

      {/* Story + Clinical Certifications */}
      <section className="grid gap-8 lg:grid-cols-12">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 lg:col-span-7">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--accent)] tabular-nums">
            {siteConfig.foundedYear} — {siteConfig.address.city}
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--fg)]">
            {t('storyTitle')}
          </h2>
          <div className="mt-5 space-y-4 text-base leading-relaxed text-[var(--fg-muted)]">
            <p>{t('storyBody1')}</p>
            <p>{t('storyBody2')}</p>
          </div>
        </div>

        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 lg:col-span-5">
          <div className="flex items-center gap-2.5 text-[var(--accent)]">
            <ShieldCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--fg)]">
              {t('certificationsTitle')}
            </h2>
          </div>

          <ul className="mt-5 space-y-3.5">
            {siteConfig.certifications.map((cert) => (
              <li
                key={cert}
                className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-sm font-medium text-[var(--fg)]"
              >
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>{cert}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Corporate Social Responsibility */}
      <section
        id="rsc"
        className="scroll-mt-28 rounded-3xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-6 sm:p-10"
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-fg)]">
            <HeartHandshake className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[var(--fg)]">
              {t('csrTitle')}
            </h2>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--fg-muted)]">
              {t('csrBody')}
            </p>
          </div>
        </div>
      </section>

      {/* Visit clinic CTA */}
      <section className="flex flex-col justify-between gap-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--fg)]">
            {t('visitTitle')}
          </h2>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[var(--fg-muted)]">
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>
                {siteConfig.address.street}, {siteConfig.address.postalCode} {siteConfig.address.city}
              </span>
            </span>
            <a
              href={siteConfig.contact.phoneHref}
              className="inline-flex min-h-11 items-center gap-2 font-bold text-[var(--fg)] hover:text-[var(--accent)] tabular-nums"
            >
              <Phone className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>{siteConfig.contact.phoneDisplay}</span>
            </a>
            <a
              href={`mailto:${siteConfig.contact.email}`}
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--fg)] hover:text-[var(--accent)]"
            >
              <Mail className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>{siteConfig.contact.email}</span>
            </a>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href={`/${loc}/contacte`}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
          >
            <span>{th('ctaAppointment')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href={`/${loc}/serveis`}
            className="inline-flex min-h-12 items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)]"
          >
            <span>{th('servicesCta')}</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
