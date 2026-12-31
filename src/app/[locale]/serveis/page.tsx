import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Cpu,
  FileCheck2,
  Footprints,
  HeartPulse,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import Link from 'next/link';
import { siteConfig } from '@/config/site';
import { getClinicalServices, getServiceOverrides } from '@/lib/catalog/repository';
import { Locale } from '@/lib/catalog/schema';
import { buildBreadcrumbJsonLd, buildServicesJsonLd } from '@/lib/seo/jsonld';
import { buildAlternates, formatLocalizedUrl, resolveSiteBaseUrl } from '@/lib/seo/metadata';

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

function getServiceIcon(serviceId: string) {
  switch (serviceId) {
    case 'svc-6':
      return Cpu;
    case 'svc-7':
      return ShieldCheck;
    case 'svc-10':
      return Footprints;
    case 'svc-8':
      return HeartPulse;
    case 'svc-9':
      return Activity;
    default:
      return Sparkles;
  }
}

interface ParsedServiceBlock {
  type: 'heading' | 'paragraph' | 'bullets';
  text?: string;
  items?: string[];
}

const ALL_CAPS_HEADING_REGEX =
  /(?:^|(?<=\.\s))([A-ZÀÈÉÍÒÓÚÜÑÇ][A-ZÀÈÉÍÒÓÚÜÑÇ'’]{2,}(?:\s+(?:D')?[A-ZÀÈÉÍÒÓÚÜÑÇ][A-ZÀÈÉÍÒÓÚÜÑÇ'’]{1,}){0,5})\s+(?=(?:[A-ZÀÈÉÍÒÓÚÜÑÇ][a-zàèéíòóúüñç]|A\s+[a-zàèéíòóúüñç]))/g;

function pushParagraphOrBullets(blocks: ParsedServiceBlock[], text: string) {
  const trimmed = text.trim();
  if (!trimmed) return;

  // Match inline bullet sequences like "equipado con: - Item 1 - Item 2 ... INSOLER fabrica..."
  const colonBulletIdx = trimmed.search(/:\s+-\s+/);
  if (colonBulletIdx !== -1) {
    const intro = trimmed.slice(0, colonBulletIdx + 1).trim();
    const afterColon = trimmed.slice(colonBulletIdx + 1).trim();
    const tailSplit = afterColon.match(/^(-\s+[\s\S]+?)(?=\s+(?:INSOLER|[A-ZÀÈÉÍÒÓÚÜÑÇ]{3,})\s+[a-zàèéíòóúüñç]|$)/);

    if (intro) blocks.push({ type: 'paragraph', text: intro });

    if (tailSplit && tailSplit[1]) {
      const bulletChunk = tailSplit[1];
      const remainder = afterColon.slice(bulletChunk.length).trim();
      const items = bulletChunk
        .replace(/^-\s+/, '')
        .split(/\s+-\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push({ type: 'bullets', items });
      }
      if (remainder) {
        blocks.push({ type: 'paragraph', text: remainder });
      }
      return;
    }
  }

  blocks.push({ type: 'paragraph', text: trimmed });
}

function parseServiceBody(raw: string): ParsedServiceBlock[] {
  const cleaned = raw
    .replace(/Ver las tablas de medidas/gi, '')
    .replace(/Veure les taules de mides/gi, '')
    .replace(/View measurement tables/gi, '')
    .replace(/Voir les tableaux de mesures/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  const blocks: ParsedServiceBlock[] = [];
  let cursor = 0;

  ALL_CAPS_HEADING_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ALL_CAPS_HEADING_REGEX.exec(cleaned)) !== null) {
    const heading = match[1]?.trim() ?? '';
    if (!heading || heading === 'INSOLER' || heading.includes('CAD-CAM')) {
      continue;
    }

    const beforeHeading = cleaned.slice(cursor, match.index).trim();
    if (beforeHeading) {
      pushParagraphOrBullets(blocks, beforeHeading);
    }

    blocks.push({ type: 'heading', text: heading });
    cursor = match.index + match[0].length;
  }

  const remaining = cleaned.slice(cursor).trim();
  if (remaining) {
    pushParagraphOrBullets(blocks, remaining);
  }

  return blocks;
}

export default async function ServicesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale as Locale;
  setRequestLocale(loc);

  const [t, tn, services, serviceOverrides] = await Promise.all([
    getTranslations('services'),
    getTranslations('nav'),
    getClinicalServices(),
    getServiceOverrides(),
  ]);
  const clinicalServices = services.filter((svc) => svc.id !== 'svc-11');

  const baseUrl = resolveSiteBaseUrl();
  const servicesJsonLd = buildServicesJsonLd(clinicalServices, loc, baseUrl);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: tn('home'), url: formatLocalizedUrl(baseUrl, loc, '') },
    { name: tn('services'), url: formatLocalizedUrl(baseUrl, loc, '/serveis') },
  ]);

  const steps = [
    { num: '01', label: t('step1') },
    { num: '02', label: t('step2') },
    { num: '03', label: t('step3') },
    { num: '04', label: t('step4') },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(servicesJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      {/* Header & clinical credentials */}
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
            {tn('services')}
          </span>
        </nav>

        <div className="inline-flex items-center gap-2 border-l-4 border-[var(--accent)] pl-3 text-xs font-extrabold uppercase tracking-wider text-[var(--accent)]">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('badge')}</span>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--fg)] sm:text-4xl lg:text-5xl">
          {t('title')}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-[var(--fg-muted)]">{t('subtitle')}</p>

        <ul className="mt-6 flex flex-wrap gap-2">
          {siteConfig.certifications.map((cert) => (
            <li
              key={cert}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--fg)]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>{cert}</span>
            </li>
          ))}
        </ul>
      </header>

      {/* Care pathway timeline */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <h2 className="text-xl font-extrabold tracking-tight text-[var(--fg)]">
          {t('processTitle')}
        </h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li
              key={step.num}
              className="relative flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-xs font-extrabold text-[var(--accent-fg)] tabular-nums">
                  {step.num}
                </span>
                {index < steps.length - 1 && (
                  <ArrowRight
                    className="hidden h-4 w-4 text-[var(--fg-muted)] lg:block"
                    aria-hidden="true"
                  />
                )}
              </div>
              <p className="mt-4 text-sm font-bold text-[var(--fg)]">{step.label}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Clinical services grid */}
      <section className="grid gap-6 md:grid-cols-2">
        {clinicalServices.map((svc) => {
          const Icon = getServiceIcon(svc.id);
          const rawBody = svc.body[loc] || svc.body.ca || svc.body.es;
          const sections = parseServiceBody(rawBody);
          const hasPaoCoverage = serviceOverrides[svc.id]?.paoCatSalut === true;

          return (
            <article
              key={svc.id}
              id={svc.id}
              className="flex scroll-mt-28 flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
            >
              <div>
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h2 className="text-xl font-extrabold tracking-tight text-[var(--fg)] sm:text-2xl">
                    {svc.title[loc]}
                  </h2>
                </div>

                {hasPaoCoverage && (
                  <div className="mt-4">
                    <a
                      href="#pao-catsalut"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
                    >
                      <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('paoBadge')}</span>
                    </a>
                  </div>
                )}

                {svc.highlights.length > 0 && (
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {svc.highlights.map((hl, idx) => (
                      <li
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--fg)]"
                      >
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                          aria-hidden="true"
                        />
                        <span>{hl[loc] || hl.ca || hl.es}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-5 space-y-3 text-sm leading-relaxed text-[var(--fg-muted)]">
                  {sections.map((block, idx) => {
                    if (block.type === 'heading' && block.text) {
                      return (
                        <h3
                          key={idx}
                          className="pt-2 text-xs font-extrabold uppercase tracking-wider text-[var(--accent)]"
                        >
                          {block.text}
                        </h3>
                      );
                    }
                    if (block.type === 'bullets' && block.items) {
                      return (
                        <ul key={idx} className="grid gap-1.5 pt-1 sm:grid-cols-2">
                          {block.items.map((item) => (
                            <li
                              key={item}
                              className="flex items-start gap-2 text-sm font-medium text-[var(--fg)]"
                            >
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                                aria-hidden="true"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      );
                    }
                    return <p key={idx}>{block.text}</p>;
                  })}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-5">
                <Link
                  href={`/${loc}/contacte?product=${encodeURIComponent(svc.title[loc])}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
                >
                  <span>{t('requestAssessment')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href={siteConfig.contact.phoneHref}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] tabular-nums"
                >
                  <Phone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>{siteConfig.contact.phoneDisplay}</span>
                </a>
              </div>
            </article>
          );
        })}

        {/* Home, Hospital & Care Residence Visits */}
        <article
          id="visites-domicili"
          className="flex scroll-mt-28 flex-col justify-between rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-6 sm:p-8"
        >
          <div>
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)]">
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--fg)] sm:text-2xl">
                {t('homeVisitsTitle')}
              </h2>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
              {t('homeVisitsDesc')}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--accent-border)] pt-5">
            <Link
              href={`/${loc}/contacte?product=${encodeURIComponent(t('homeVisitsTitle'))}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
            >
              <span>{t('requestAssessment')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href={siteConfig.contact.phoneHref}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] tabular-nums"
            >
              <Phone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{siteConfig.contact.phoneDisplay}</span>
            </a>
          </div>
        </article>
      </section>

      {/* CatSalut PAO Practical Guide */}
      <section
        id="pao-catsalut"
        aria-labelledby="pao-guide-title"
        className="scroll-mt-28 rounded-3xl border border-[var(--accent-border)] bg-[var(--surface)] p-6 sm:p-10"
      >
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('paoGuideBadge')}</span>
          </span>
          <h2
            id="pao-guide-title"
            className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--fg)] sm:text-3xl"
          >
            {t('paoGuideTitle')}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
            {t('paoGuideSubtitle')}
          </p>
        </div>

        <ol className="mt-7 grid gap-4 md:grid-cols-3">
          <li className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5">
            <h3 className="text-sm font-extrabold text-[var(--fg)]">{t('paoStep1Title')}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
              {t('paoStep1Desc')}
            </p>
          </li>
          <li className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5">
            <h3 className="text-sm font-extrabold text-[var(--fg)]">{t('paoStep2Title')}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
              {t('paoStep2Desc')}
            </p>
          </li>
          <li className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5">
            <h3 className="text-sm font-extrabold text-[var(--fg)]">{t('paoStep3Title')}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
              {t('paoStep3Desc')}
            </p>
          </li>
        </ol>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-6">
          <Link
            href={`/${loc}/contacte?product=${encodeURIComponent('PAO CatSalut')}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
          >
            <span>{t('paoCtaButton')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href={siteConfig.contact.phoneHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] tabular-nums"
          >
            <Phone className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{siteConfig.contact.phoneDisplay}</span>
          </a>
          <Link
            href={`/${loc}#faq-section-title`}
            className="inline-flex min-h-11 items-center gap-1.5 px-3 text-sm font-bold text-[var(--accent)] hover:underline"
          >
            <span>{t('paoFaqLink')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Bottom clinical CTA */}
      <section className="flex flex-col justify-between gap-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--fg)]">
            {t('ctaTitle')}
          </h2>
          <p className="mt-2 text-sm text-[var(--fg-muted)]">
            {siteConfig.address.street} · {siteConfig.address.postalCode} {siteConfig.address.city}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/${loc}/contacte`}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
          >
            <span>{t('ctaButton')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
