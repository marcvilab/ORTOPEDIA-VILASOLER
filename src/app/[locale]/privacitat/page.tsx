import { setRequestLocale } from 'next-intl/server';
import { siteConfig } from '@/config/site';

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold text-[var(--fg)]">Política de Privacitat (RGPD / LOPDGDD)</h1>
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm leading-relaxed text-[var(--fg-muted)]">
        <p><strong className="text-[var(--fg)]">Responsable del tractament:</strong> {siteConfig.legalName} ({siteConfig.taxId})</p>
        <p><strong className="text-[var(--fg)]">Finalitat:</strong> Atendre sol·licituds de informació, cites o pressupostos enviades voluntàriament a través del formulari de contacte.</p>
        <p><strong className="text-[var(--fg)]">Minimització de dades de salut (Art. 9 RGPD):</strong> No sol·licitem ni emmagatzemem historials mèdics, diagnòstics ni receptes a través del lloc web.</p>
        <p><strong className="text-[var(--fg)]">Drets:</strong> Pots exercir els teus drets d&apos;accés, rectificació, supressió, oposició, limitació i portabilitat escrivint a {siteConfig.contact.email}, així com presentar reclamació davant l&apos;AEPD o l&apos;APDCAT.</p>
      </div>
    </article>
  );
}
