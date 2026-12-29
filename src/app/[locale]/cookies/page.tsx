import { setRequestLocale } from 'next-intl/server';

export default async function CookiesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold text-[var(--fg)]">Política de Cookies</h1>
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm leading-relaxed text-[var(--fg-muted)]">
        <p>Aquesta web utilitza únicament emmagatzematge tècnic imprescindible per recordar la teva preferència de tema (clar/fosc), idioma i l&apos;estat del banner de consentiment.</p>
        <p>No s&apos;executen scripts de seguiment ni mapes de tercers (Google Maps) sense una acció explícita prèvia per part teva.</p>
      </div>
    </article>
  );
}
