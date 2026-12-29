'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

export const CONSENT_STORAGE_KEY = 'os_cookie_consent_v1';

export function CookieBanner() {
  const t = useTranslations('cookies');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!saved) {
      setVisible(true);
    }
    const handler = () => setVisible(true);
    window.addEventListener('open-cookie-settings', handler);
    return () => window.removeEventListener('open-cookie-settings', handler);
  }, []);

  function saveChoice(choice: 'accepted' | 'rejected') {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    window.dispatchEvent(new CustomEvent('cookie-consent-updated', { detail: choice }));
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside
      aria-label={t('title')}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl sm:p-6"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-base font-semibold text-[var(--fg)]">{t('title')}</h2>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">{t('description')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => saveChoice('rejected')}
            className="min-h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--fg)] transition hover:border-[var(--accent)]"
          >
            {t('reject')}
          </button>
          <button
            type="button"
            onClick={() => saveChoice('accepted')}
            className="min-h-11 rounded-xl border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
          >
            {t('accept')}
          </button>
        </div>
      </div>
    </aside>
  );
}
