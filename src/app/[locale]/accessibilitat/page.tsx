import { setRequestLocale } from 'next-intl/server';
import { siteConfig } from '@/config/site';

export default async function AccessibilityPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold text-[var(--fg)]">Declaració d&apos;Accessibilitat</h1>
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm leading-relaxed text-[var(--fg-muted)]">
        <p>Ortopèdia Soler es compromet a garantir l&apos;accessibilitat digital d&apos;acord amb les pautes WCAG 2.2 nivell AA (i objectiu AAA en contrast), l&apos;estàndard UNE-EN 301 549 i la Llei 11/2023.</p>
        <p>Inclou mode clar/fosc d&apos;alt contrast, navegació completa per teclat, dianes tàctils mínimes de 44×44 px i respecte a la preferència de moviment reduït.</p>
        <p>Si detectes qualsevol barrera d&apos;accessibilitat, contacta amb nosaltres a {siteConfig.contact.email} o al {siteConfig.contact.phoneDisplay}.</p>
      </div>
    </article>
  );
}
