import { ChevronDown, HelpCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { buildFaqJsonLd } from '@/lib/seo/jsonld';

export async function FaqSection() {
  const t = await getTranslations('faq');

  const items = [
    { q: t('q1'), a: t('a1') },
    { q: t('q2'), a: t('a2') },
    { q: t('q3'), a: t('a3') },
    { q: t('q4'), a: t('a4') },
    { q: t('q5'), a: t('a5') },
  ];

  const jsonLd = buildFaqJsonLd(
    items.map((item) => ({ question: item.q, answer: item.a }))
  );

  return (
    <section
      aria-labelledby="faq-section-title"
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {t('badge')}
          </span>
          <h2
            id="faq-section-title"
            className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--fg)] sm:text-3xl"
          >
            {t('title')}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
            {t('subtitle')}
          </p>
        </div>

        <div className="space-y-3 lg:col-span-8">
          {items.map((item, idx) => (
            <details
              key={idx}
              className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors open:border-[var(--accent-border)] open:bg-[var(--surface)]"
            >
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[var(--fg)] marker:content-none sm:text-base">
                <span>{item.q}</span>
                <ChevronDown
                  className="h-5 w-5 shrink-0 text-[var(--accent)] transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="border-t border-[var(--border)] px-5 py-4 text-sm leading-relaxed text-[var(--fg-muted)]">
                {item.a}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
