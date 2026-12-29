'use client';

import { MapPin, ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { siteConfig } from '@/config/site';

export function ContactForm() {
  const t = useTranslations('contact');
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [mapLoaded, setMapLoaded] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    productInterest: '',
    message: '',
    consent: false,
    website: '',
  });

  useEffect(() => {
    const prod = searchParams.get('product');
    if (prod) {
      setForm((prev) => ({ ...prev, productInterest: prod }));
    }
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('sending');

    if (process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true') {
      const subject = encodeURIComponent(
        `Consulta web Ortopèdia Soler${form.productInterest ? `: ${form.productInterest}` : ''}`
      );
      const body = encodeURIComponent(
        `Nom: ${form.name}\nEmail: ${form.email}\nTelèfon: ${form.phone || '-'}\nProducte: ${form.productInterest || '-'}\n\n${form.message}`
      );
      window.location.href = `mailto:${siteConfig.contact.email}?subject=${subject}&body=${body}`;
      setStatus('success');
      return;
    }

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        setStatus('error');
        return;
      }
      setStatus('success');
      setForm({
        name: '',
        email: '',
        phone: '',
        productInterest: '',
        message: '',
        consent: false,
        website: '',
      });
    } catch {
      setStatus('error');
    }
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <h2 className="text-xl font-bold text-[var(--fg)]">{t('formTitle')}</h2>

        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-[var(--fg)]">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>{t('privacyWarning')}</p>
        </div>

        {/* Honeypot anti-spam */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={(e) => setForm({ ...form, website: e.target.value })}
          className="hidden"
          aria-hidden="true"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="c-name" className="block text-sm font-semibold text-[var(--fg)]">
              {t('nameLabel')} *
            </label>
            <input
              id="c-name"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1.5 h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)]"
            />
          </div>
          <div>
            <label htmlFor="c-email" className="block text-sm font-semibold text-[var(--fg)]">
              {t('emailInputLabel')} *
            </label>
            <input
              id="c-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1.5 h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)]"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="c-phone" className="block text-sm font-semibold text-[var(--fg)]">
              {t('phoneInputLabel')}
            </label>
            <input
              id="c-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1.5 h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)]"
            />
          </div>
          <div>
            <label htmlFor="c-prod" className="block text-sm font-semibold text-[var(--fg)]">
              {t('productLabel')}
            </label>
            <input
              id="c-prod"
              value={form.productInterest}
              onChange={(e) => setForm({ ...form, productInterest: e.target.value })}
              className="mt-1.5 h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="c-msg" className="block text-sm font-semibold text-[var(--fg)]">
            {t('messageLabel')} *
          </label>
          <textarea
            id="c-msg"
            required
            minLength={5}
            rows={4}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-sm text-[var(--fg)]"
          />
        </div>

        <label className="flex cursor-pointer items-start gap-3 text-sm text-[var(--fg-muted)]">
          <input
            type="checkbox"
            required
            checked={form.consent}
            onChange={(e) => setForm({ ...form, consent: e.target.checked })}
            className="mt-1 h-5 w-5 rounded border-[var(--border)] accent-[var(--accent)]"
          />
          <span>{t('consentLabel')}</span>
        </label>

        {status === 'success' && (
          <p className="rounded-xl bg-emerald-500/15 p-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            {t('success')}
          </p>
        )}
        {status === 'error' && (
          <p className="rounded-xl bg-red-500/15 p-3 text-sm font-medium text-[var(--danger)]">
            {t('error')}
          </p>
        )}

        <button
          type="submit"
          disabled={status === 'sending'}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          {status === 'sending' ? t('sending') : t('submit')}
        </button>
      </form>

      {/* Privacy-first Map Facade (no external iframe until user clicks) */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        {!mapLoaded ? (
          <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
            <MapPin className="h-8 w-8 text-[var(--accent)]" />
            <p className="font-semibold text-[var(--fg)]">{t('mapFacadeTitle')}</p>
            <p className="max-w-md text-xs text-[var(--fg-muted)]">{t('mapFacadeNote')}</p>
            <button
              type="button"
              onClick={() => setMapLoaded(true)}
              className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent)] transition hover:bg-[var(--accent-soft)]"
            >
              {t('mapFacadeButton')}
            </button>
          </div>
        ) : (
          <iframe
            title={t('mapFacadeTitle')}
            src="https://maps.google.com/maps?q=Bernat%20Boades%2015,%2017005%20Girona&t=&z=16&ie=UTF8&iwloc=&output=embed"
            className="h-72 w-full border-0"
            loading="lazy"
          />
        )}
      </div>
    </div>
  );
}
