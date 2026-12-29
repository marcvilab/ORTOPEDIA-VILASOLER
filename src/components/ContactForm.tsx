'use client';

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MapPin,
  ShieldAlert,
  Tag,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { siteConfig } from '@/config/site';

interface ContactFormState {
  name: string;
  email: string;
  phone: string;
  productInterest: string;
  message: string;
  consent: boolean;
  website: string;
}

type FieldName = 'name' | 'email' | 'phone' | 'message' | 'consent';
type FieldErrors = Partial<Record<FieldName, string>>;

const MAX_MESSAGE_LEN = 2000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHAR_REGEX = /^[+\d][\d\s().-]{5,39}$/;

export function ContactForm() {
  const t = useTranslations('contact');
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<
    'idle' | 'sending' | 'success' | 'static_sent' | 'error'
  >('idle');
  const [mapLoaded, setMapLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showValidationSummary, setShowValidationSummary] = useState(false);

  const [form, setForm] = useState<ContactFormState>({
    name: '',
    email: '',
    phone: '',
    productInterest: '',
    message: '',
    consent: false,
    website: '',
  });
  const [prefilledProduct, setPrefilledProduct] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const consentRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prod = searchParams.get('product')?.trim() ?? '';
    if (prod) {
      setPrefilledProduct(prod);
      setForm((prev) => ({ ...prev, productInterest: prod }));
    }
  }, [searchParams]);

  function validateField(field: FieldName, state: ContactFormState): string | undefined {
    if (field === 'name') {
      const len = state.name.trim().length;
      if (len < 2 || len > 120) return t('validationName');
      return undefined;
    }
    if (field === 'email') {
      const trimmed = state.email.trim();
      if (!trimmed || trimmed.length > 180 || !EMAIL_REGEX.test(trimmed)) {
        return t('validationEmail');
      }
      return undefined;
    }
    if (field === 'phone') {
      const trimmed = state.phone.trim();
      if (!trimmed) return undefined;
      const digits = trimmed.replace(/\D/g, '');
      if (digits.length < 6 || trimmed.length > 40 || !PHONE_CHAR_REGEX.test(trimmed)) {
        return t('validationPhone');
      }
      return undefined;
    }
    if (field === 'message') {
      const len = state.message.trim().length;
      if (len < 5 || len > MAX_MESSAGE_LEN) return t('validationMessage');
      return undefined;
    }
    if (field === 'consent') {
      if (!state.consent) return t('validationConsent');
      return undefined;
    }
    return undefined;
  }

  function validateAll(state: ContactFormState): FieldErrors {
    const next: FieldErrors = {};
    const fields: FieldName[] = ['name', 'email', 'phone', 'message', 'consent'];
    for (const f of fields) {
      const msg = validateField(f, state);
      if (msg) next[f] = msg;
    }
    return next;
  }

  function updateField<K extends keyof ContactFormState>(
    field: K,
    value: ContactFormState[K]
  ) {
    const nextState = { ...form, [field]: value };
    setForm(nextState);
    if (status === 'error' || status === 'success' || status === 'static_sent') {
      setStatus('idle');
    }
    const validatedField: FieldName | null =
      field === 'name' ||
      field === 'email' ||
      field === 'phone' ||
      field === 'message' ||
      field === 'consent'
        ? field
        : null;

    if (validatedField && (touched[validatedField] || errors[validatedField])) {
      const err = validateField(validatedField, nextState);
      setErrors((prev) => {
        const copy = { ...prev };
        if (err) copy[validatedField] = err;
        else delete copy[validatedField];
        return copy;
      });
    }
  }

  function handleBlur(field: FieldName) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, form);
    setErrors((prev) => {
      const copy = { ...prev };
      if (err) copy[field] = err;
      else delete copy[field];
      return copy;
    });
  }

  function focusFirstInvalid(nextErrors: FieldErrors) {
    const order: Array<[FieldName, React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>]> = [
      ['name', nameRef],
      ['email', emailRef],
      ['phone', phoneRef],
      ['message', messageRef],
      ['consent', consentRef],
    ];
    for (const [key, ref] of order) {
      if (nextErrors[key]) {
        ref.current?.focus();
        break;
      }
    }
  }

  function buildSummaryText(): string {
    return [
      `${t('nameLabel')}: ${form.name.trim()}`,
      `${t('emailInputLabel')}: ${form.email.trim()}`,
      `${t('phoneInputLabel')}: ${form.phone.trim() || '-'}`,
      `${t('productLabel')}: ${form.productInterest.trim() || '-'}`,
      '',
      form.message.trim(),
    ].join('\n');
  }

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopied(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors = validateAll(form);
    setTouched({
      name: true,
      email: true,
      phone: true,
      message: true,
      consent: true,
    });
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setShowValidationSummary(true);
      focusFirstInvalid(nextErrors);
      return;
    }

    setShowValidationSummary(false);
    setStatus('sending');

    if (process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true') {
      const trimmedProd = form.productInterest.trim();
      const subject = encodeURIComponent(
        `Consulta web Ortopèdia Soler${trimmedProd ? `: ${trimmedProd}` : ''}`
      );
      const body = encodeURIComponent(buildSummaryText());
      window.location.href = `mailto:${siteConfig.contact.email}?subject=${subject}&body=${body}`;
      setStatus('static_sent');
      return;
    }

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          productInterest: form.productInterest.trim(),
          message: form.message.trim(),
          consent: form.consent,
          website: form.website,
        }),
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
      setPrefilledProduct('');
      setErrors({});
      setTouched({});
    } catch {
      setStatus('error');
    }
  }

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <div className="space-y-8">
      <form
        noValidate
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8"
      >
        <h2 className="text-xl font-bold text-[var(--fg)]">{t('formTitle')}</h2>

        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-[var(--fg)]">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400"
            aria-hidden="true"
          />
          <p>{t('privacyWarning')}</p>
        </div>

        {prefilledProduct && form.productInterest && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--accent)]">
            <Tag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {t('prefilledProductBadge')}{' '}
              <strong className="font-bold">{form.productInterest}</strong>
            </span>
          </div>
        )}

        {showValidationSummary && hasErrors && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--danger)]/40 bg-red-500/10 p-3.5 text-sm font-medium text-[var(--danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{t('validationSummary')}</p>
          </div>
        )}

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
              {t('nameLabel')} <span aria-hidden="true">*</span>
            </label>
            <input
              ref={nameRef}
              id="c-name"
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              onBlur={() => handleBlur('name')}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'c-name-error' : undefined}
              className={`mt-1.5 h-12 w-full rounded-xl border bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)] transition focus:outline-none ${
                errors.name
                  ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                  : 'border-[var(--border)] focus:border-[var(--accent)]'
              }`}
            />
            {errors.name && (
              <p id="c-name-error" className="mt-1.5 text-xs font-medium text-[var(--danger)]">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="c-email" className="block text-sm font-semibold text-[var(--fg)]">
              {t('emailInputLabel')} <span aria-hidden="true">*</span>
            </label>
            <input
              ref={emailRef}
              id="c-email"
              type="email"
              required
              maxLength={180}
              autoComplete="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              onBlur={() => handleBlur('email')}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'c-email-error' : undefined}
              className={`mt-1.5 h-12 w-full rounded-xl border bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)] transition focus:outline-none ${
                errors.email
                  ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                  : 'border-[var(--border)] focus:border-[var(--accent)]'
              }`}
            />
            {errors.email && (
              <p id="c-email-error" className="mt-1.5 text-xs font-medium text-[var(--danger)]">
                {errors.email}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="c-phone" className="block text-sm font-semibold text-[var(--fg)]">
              {t('phoneInputLabel')}
            </label>
            <input
              ref={phoneRef}
              id="c-phone"
              type="tel"
              maxLength={40}
              autoComplete="tel"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              onBlur={() => handleBlur('phone')}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? 'c-phone-error' : undefined}
              className={`mt-1.5 h-12 w-full rounded-xl border bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)] transition focus:outline-none ${
                errors.phone
                  ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                  : 'border-[var(--border)] focus:border-[var(--accent)]'
              }`}
            />
            {errors.phone && (
              <p id="c-phone-error" className="mt-1.5 text-xs font-medium text-[var(--danger)]">
                {errors.phone}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="c-prod" className="block text-sm font-semibold text-[var(--fg)]">
              {t('productLabel')}
            </label>
            <input
              id="c-prod"
              maxLength={180}
              value={form.productInterest}
              onChange={(e) => updateField('productInterest', e.target.value)}
              className="mt-1.5 h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--fg)] transition focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="c-msg" className="block text-sm font-semibold text-[var(--fg)]">
              {t('messageLabel')} <span aria-hidden="true">*</span>
            </label>
            <span className="tabular-nums text-xs text-[var(--fg-muted)]">
              {t('charactersCount', { count: form.message.length, max: MAX_MESSAGE_LEN })}
            </span>
          </div>
          <textarea
            ref={messageRef}
            id="c-msg"
            required
            minLength={5}
            maxLength={MAX_MESSAGE_LEN}
            rows={4}
            value={form.message}
            onChange={(e) => updateField('message', e.target.value)}
            onBlur={() => handleBlur('message')}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? 'c-msg-error' : undefined}
            className={`mt-1.5 w-full rounded-xl border bg-[var(--bg)] p-3.5 text-sm text-[var(--fg)] transition focus:outline-none ${
              errors.message
                ? 'border-[var(--danger)] focus:border-[var(--danger)]'
                : 'border-[var(--border)] focus:border-[var(--accent)]'
            }`}
          />
          {errors.message && (
            <p id="c-msg-error" className="mt-1.5 text-xs font-medium text-[var(--danger)]">
              {errors.message}
            </p>
          )}
        </div>

        <div>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm text-[var(--fg-muted)]">
            <input
              ref={consentRef}
              id="c-consent"
              type="checkbox"
              required
              checked={form.consent}
              onChange={(e) => {
                setTouched((prev) => ({ ...prev, consent: true }));
                updateField('consent', e.target.checked);
              }}
              aria-invalid={Boolean(errors.consent)}
              aria-describedby={errors.consent ? 'c-consent-error' : undefined}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-[var(--border)] accent-[var(--accent)]"
            />
            <span>
              {t('consentLabel')} <span aria-hidden="true">*</span>
            </span>
          </label>
          {errors.consent && (
            <p id="c-consent-error" className="mt-1 text-xs font-medium text-[var(--danger)]">
              {errors.consent}
            </p>
          )}
        </div>

        {status === 'success' && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 p-3.5 text-sm font-medium text-emerald-800 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p>{t('success')}</p>
          </div>
        )}

        {status === 'static_sent' && (
          <div
            role="status"
            className="space-y-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4 text-sm text-[var(--fg)]"
          >
            <div className="flex items-start gap-2.5 font-medium text-[var(--accent)]">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p>{t('staticMailNotice', { email: siteConfig.contact.email })}</p>
            </div>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--accent)] transition hover:border-[var(--accent)]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {t('copiedMessage')}
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  {t('copyMessage')}
                </>
              )}
            </button>
          </div>
        )}

        {status === 'error' && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--danger)]/40 bg-red-500/15 p-3.5 text-sm font-medium text-[var(--danger)]"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p>{t('error')}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={status === 'sending'}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-fg)] shadow-[var(--shadow-sm)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
        >
          {status === 'sending' ? t('sending') : t('submit')}
        </button>
      </form>

      {/* Privacy-first Map Facade (no external iframe until user clicks) */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]">
        {!mapLoaded ? (
          <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <MapPin className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="font-semibold text-[var(--fg)]">{t('mapFacadeTitle')}</p>
            <p className="max-w-md text-xs leading-relaxed text-[var(--fg-muted)]">
              {t('mapFacadeNote')}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setMapLoaded(true)}
                className="inline-flex min-h-11 items-center rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 text-sm font-semibold text-[var(--accent)] transition hover:opacity-90"
              >
                {t('mapFacadeButton')}
              </button>
              <a
                href="https://maps.google.com/?q=Bernat+Boades+15,+17005+Girona"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-semibold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {t('openExternalMap')}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : (
          <iframe
            title={t('mapFacadeTitle')}
            src="https://maps.google.com/maps?q=Bernat%20Boades%2015,%2017005%20Girona&t=&z=16&ie=UTF8&iwloc=&output=embed"
            className="h-72 w-full border-0 sm:h-80"
            loading="lazy"
          />
        )}
      </div>
    </div>
  );
}
