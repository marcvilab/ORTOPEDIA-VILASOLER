'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Locale, ProductImage } from '@/lib/catalog/schema';
import { resolveMediaUrl } from '@/lib/media-url';

export function ProductGallery({
  images,
  productName,
  locale,
}: {
  images: ProductImage[];
  productName: string;
  locale: Locale;
}) {
  // Deduplicate identical sha256 hashes while preserving order
  const uniqueImages = images.filter(
    (img, idx, arr) => arr.findIndex((other) => other.sha256 === img.sha256) === idx
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const activeImg = uniqueImages[activeIndex] ?? uniqueImages[0];

  return (
    <div className="space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        {activeImg ? (
          <Image
            key={activeImg.id}
            src={resolveMediaUrl(activeImg.url)}
            alt={activeImg.alt[locale] || productName}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-contain p-6 transition-opacity duration-200"
            placeholder={activeImg.blurDataURL ? 'blur' : 'empty'}
            blurDataURL={activeImg.blurDataURL}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-[var(--fg-muted)]">
            Ortopèdia Soler
          </div>
        )}
      </div>

      {uniqueImages.length > 1 && (
        <div className="grid grid-cols-4 gap-3" role="list" aria-label={productName}>
          {uniqueImages.slice(0, 8).map((img, idx) => {
            const selected = idx === activeIndex;
            return (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`${productName} (${idx + 1}/${uniqueImages.length})`}
                aria-pressed={selected}
                className={`relative aspect-square overflow-hidden rounded-xl border bg-[var(--surface)] transition ${
                  selected
                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                    : 'border-[var(--border)] hover:border-[var(--accent)]'
                }`}
              >
                <Image
                  src={resolveMediaUrl(img.url)}
                  alt={img.alt[locale] || `${productName} ${idx + 1}`}
                  fill
                  sizes="150px"
                  className="object-contain p-2"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
