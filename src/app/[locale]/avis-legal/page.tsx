import { setRequestLocale } from 'next-intl/server';
import { isConfirmedField, siteConfig } from '@/config/site';

export default async function LegalNoticePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold text-[var(--fg)]">Avís Legal (LSSI-CE)</h1>
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm leading-relaxed text-[var(--fg-muted)]">
        <p>
          <strong className="text-[var(--fg)]">Establiment:</strong>{' '}
          {isConfirmedField(siteConfig.legalName) ? siteConfig.legalName : siteConfig.brandName}
        </p>
        {isConfirmedField(siteConfig.taxId) && (
          <p>
            <strong className="text-[var(--fg)]">NIF/CIF:</strong> {siteConfig.taxId}
          </p>
        )}
        <p>
          <strong className="text-[var(--fg)]">Adreça:</strong> {siteConfig.address.street},{' '}
          {siteConfig.address.postalCode} {siteConfig.address.city}
        </p>
        <p>
          <strong className="text-[var(--fg)]">Telèfon / Email:</strong>{' '}
          {siteConfig.contact.phoneDisplay} · {siteConfig.contact.email}
        </p>
        <p>
          <strong className="text-[var(--fg)]">Autorització sanitària:</strong>{' '}
          {isConfirmedField(siteConfig.healthRegistryNumber)
            ? `${siteConfig.healthRegistryNumber} · `
            : ''}
          Establiment sanitari E.4 Ortopedias (RD 1277/2003 · Decret 203/2026)
        </p>
        {isConfirmedField(siteConfig.technicalDirector) && (
          <p>
            <strong className="text-[var(--fg)]">Direcció tècnica:</strong>{' '}
            {siteConfig.technicalDirector}
          </p>
        )}
      </div>
    </article>
  );
}
