'use client';

import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Locale, ProductImage } from '@/lib/catalog/schema';
import { resolveMediaUrl } from '@/lib/media-url';

const SIZE_VARIANT_REGEX = /-(large|thickbox|home|medium|small|cart)\//i;

function dedupProductImages(images: ProductImage[]): ProductImage[] {
  const byCanonical = new Map<string, ProductImage>();
  for (const img of images) {
    const canonicalKey = img.sourceUrl
      ? img.sourceUrl.replace(SIZE_VARIANT_REGEX, '/')
      : img.id;
    const existing = byCanonical.get(canonicalKey);
    const area = img.width * img.height;
    const existingArea = existing ? existing.width * existing.height : -1;
    if (!existing || area > existingArea) {
      byCanonical.set(canonicalKey, img);
    }
  }

  const deduped: ProductImage[] = [];
  const seenSha = new Set<string>();
  for (const img of byCanonical.values()) {
    if (!seenSha.has(img.sha256)) {
      seenSha.add(img.sha256);
      deduped.push(img);
    }
  }
  return deduped;
}

export function ProductGallery({
  images,
  productName,
  locale,
}: {
  images: ProductImage[];
  productName: string;
  locale: Locale;
}) {
  const t = useTranslations('catalog');
  const uniqueImages = useMemo(() => dedupProductImages(images), [images]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);

  const zoomTriggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const wasZoomedRef = useRef(false);

  const safeIndex = activeIndex < uniqueImages.length ? activeIndex : 0;
  const activeImg = uniqueImages[safeIndex] ?? uniqueImages[0];
  const hasMultiple = uniqueImages.length > 1;

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev - 1 + uniqueImages.length) % uniqueImages.length);
  }, [hasMultiple, uniqueImages.length]);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % uniqueImages.length);
  }, [hasMultiple, uniqueImages.length]);

  useEffect(() => {
    setActiveIndex(0);
    setIsZoomed(false);
  }, [uniqueImages]);

  useEffect(() => {
    if (isZoomed) {
      wasZoomedRef.current = true;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      closeButtonRef.current?.focus();

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          setIsZoomed(false);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goPrev();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          goNext();
        } else if (e.key === 'Tab' && dialogRef.current) {
          const focusables = Array.from(
            dialogRef.current.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
            )
          );
          if (focusables.length === 0) return;
          const first = focusables[0]!;
          const last = focusables[focusables.length - 1]!;
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      window.addEventListener('keydown', onKeyDown);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        document.body.style.overflow = previousOverflow;
      };
    } else if (wasZoomedRef.current) {
      wasZoomedRef.current = false;
      zoomTriggerRef.current?.focus();
    }
  }, [isZoomed, goPrev, goNext]);

  function handleGalleryKeyDown(e: React.KeyboardEvent, focusThumbs = false) {
    if (!hasMultiple) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowLeft') {
      nextIdx = (safeIndex - 1 + uniqueImages.length) % uniqueImages.length;
    } else if (e.key === 'ArrowRight') {
      nextIdx = (safeIndex + 1) % uniqueImages.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = uniqueImages.length - 1;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveIndex(nextIdx);
      if (focusThumbs) {
        thumbRefs.current[nextIdx]?.focus();
      }
    }
  }

  return (
    <div className="space-y-4">
      <div
        className="group relative aspect-square overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]"
        onKeyDown={(e) => handleGalleryKeyDown(e, false)}
      >
        {activeImg ? (
          <button
            ref={zoomTriggerRef}
            type="button"
            onClick={() => setIsZoomed(true)}
            aria-label={`${t('zoomImage')}: ${activeImg.alt[locale] || productName}`}
            className="relative flex h-full w-full cursor-zoom-in items-center justify-center focus-visible:outline-offset-[-4px]"
          >
            <Image
              key={activeImg.id}
              src={resolveMediaUrl(activeImg.url)}
              alt={activeImg.alt[locale] || productName}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-contain p-6 transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              placeholder={activeImg.blurDataURL ? 'blur' : 'empty'}
              blurDataURL={activeImg.blurDataURL}
            />
            <span
              aria-hidden="true"
              className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 text-[var(--fg)] shadow-[var(--shadow-sm)] transition group-hover:border-[var(--accent)] group-hover:text-[var(--accent)]"
            >
              <Expand className="h-4 w-4" />
            </span>
          </button>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-[var(--fg-muted)]">
            Ortopèdia Soler
          </div>
        )}

        {activeImg && hasMultiple && (
          <span className="tabular-nums pointer-events-none absolute left-3 top-3 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-1 text-xs font-semibold text-[var(--fg)] shadow-[var(--shadow-sm)]">
            {safeIndex + 1} / {uniqueImages.length}
          </span>
        )}

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label={t('previousImage')}
              className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/95 text-[var(--fg)] shadow-[var(--shadow-sm)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={t('nextImage')}
              className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/95 text-[var(--fg)] shadow-[var(--shadow-sm)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {hasMultiple && (
        <ul
          className="grid grid-cols-4 gap-3 sm:grid-cols-5"
          aria-label={productName}
          onKeyDown={(e) => handleGalleryKeyDown(e, true)}
        >
          {uniqueImages.slice(0, 10).map((img, idx) => {
            const selected = idx === safeIndex;
            return (
              <li key={img.id}>
                <button
                  ref={(el) => {
                    thumbRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`${productName} (${idx + 1}/${uniqueImages.length})`}
                  aria-pressed={selected}
                  className={`relative aspect-square w-full overflow-hidden rounded-xl border bg-[var(--surface)] transition motion-reduce:transition-none ${
                    selected
                      ? 'border-2 border-[var(--accent)] ring-2 ring-[var(--accent-border)] shadow-[var(--shadow-sm)]'
                      : 'border-[var(--border)] opacity-75 hover:border-[var(--accent)] hover:opacity-100'
                  }`}
                >
                  <Image
                    src={resolveMediaUrl(img.url)}
                    alt={img.alt[locale] || `${productName} ${idx + 1}`}
                    fill
                    sizes="150px"
                    className="object-contain p-2"
                  />
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 bottom-1 h-1 rounded-full bg-[var(--accent)]"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {isZoomed && activeImg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={productName}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsZoomed(false);
            }
          }}
        >
          <div
            ref={dialogRef}
            className="relative flex w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[var(--fg)]">{productName}</p>
                {hasMultiple && (
                  <p className="tabular-nums text-xs text-[var(--fg-muted)]">
                    {safeIndex + 1} / {uniqueImages.length}
                  </p>
                )}
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setIsZoomed(false)}
                aria-label={t('closeZoom')}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative aspect-square max-h-[75vh] w-full bg-[var(--surface)]">
              <Image
                key={`zoom-${activeImg.id}`}
                src={resolveMediaUrl(activeImg.url)}
                alt={activeImg.alt[locale] || productName}
                fill
                sizes="(max-width: 1024px) 95vw, 896px"
                className="object-contain p-6 sm:p-10"
              />

              {hasMultiple && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label={t('previousImage')}
                    className="absolute left-3 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/95 text-[var(--fg)] shadow-[var(--shadow-md)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <ChevronLeft className="h-6 w-6" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label={t('nextImage')}
                    className="absolute right-3 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/95 text-[var(--fg)] shadow-[var(--shadow-md)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <ChevronRight className="h-6 w-6" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
