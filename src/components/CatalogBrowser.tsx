'use client';

import { Search, X } from 'lucide-react';
import MiniSearch from 'minisearch';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Category, Locale, Product } from '@/lib/catalog/schema';
import { resolveMediaUrl } from '@/lib/media-url';

interface CatalogBrowserProps {
  locale: Locale;
  products: Product[];
  categories: Category[];
}

const PAGE_SIZE = 24;

export function CatalogBrowser({
  locale,
  products,
  categories,
}: CatalogBrowserProps) {
  const t = useTranslations('catalog');
  const searchParams = useSearchParams();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get('cat') || 'all');
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    const cat = searchParams.get('cat');
    if (cat) setSelectedCategory(cat);
  }, [searchParams]);

  const brands = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.brand?.trim()) set.add(p.brand.trim());
    }
    return [...set].sort();
  }, [products]);

  const miniSearch = useMemo(() => {
    const ms = new MiniSearch({
      fields: ['name', 'shortDescription', 'brand'],
      storeFields: ['id'],
      searchOptions: {
        boost: { name: 3, brand: 2 },
        fuzzy: 0.2,
        prefix: true,
      },
    });
    ms.addAll(
      products.map((p) => ({
        id: p.id,
        name: p.name[locale],
        shortDescription: p.shortDescription[locale],
        brand: p.brand ?? '',
      }))
    );
    return ms;
  }, [products, locale]);

  const filtered = useMemo(() => {
    let list = products;
    if (selectedCategory !== 'all') {
      list = list.filter(
        (p) => p.categoryId === selectedCategory || p.subcategoryIds.includes(selectedCategory)
      );
    }
    if (selectedBrand !== 'all') {
      list = list.filter((p) => p.brand?.trim() === selectedBrand);
    }
    if (query.trim().length > 0) {
      const hits = new Set(miniSearch.search(query).map((r) => String(r.id)));
      list = list.filter((p) => hits.has(p.id));
    }
    return list;
  }, [products, selectedCategory, selectedBrand, query, miniSearch]);

  const visibleProducts = filtered.slice(0, visibleLimit);
  const remaining = Math.max(0, filtered.length - visibleProducts.length);
  const hasActiveFilters =
    query.trim().length > 0 || selectedCategory !== 'all' || selectedBrand !== 'all';

  function resetFilters() {
    setQuery('');
    setSelectedCategory('all');
    setSelectedBrand('all');
    setVisibleLimit(PAGE_SIZE);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--fg-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-11 pr-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            aria-label={t('allCategories')}
            className="h-12 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="all">{t('allCategories')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name[locale]}
              </option>
            ))}
          </select>

          {brands.length > 0 && (
            <select
              value={selectedBrand}
              onChange={(e) => {
                setSelectedBrand(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              aria-label={t('allBrands')}
              className="h-12 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="all">{t('allBrands')}</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Quick category pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setVisibleLimit(PAGE_SIZE);
            }}
            className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:border-[var(--accent)]'
            }`}
          >
            {t('allCategories')}
          </button>
          {categories.slice(0, 7).map((c) => {
            const active = selectedCategory === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(active ? 'all' : c.id);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:border-[var(--accent)]'
                }`}
              >
                {c.name[locale]}
              </button>
            );
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              <X className="h-3.5 w-3.5" />
              {t('clearFilters')}
            </button>
          )}
        </div>
      </div>

      <p className="text-sm font-medium text-[var(--fg-muted)]">
        {t('resultsCount', { count: filtered.length })}
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center text-[var(--fg-muted)]">
          {t('noResults')}
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((product) => {
              const primaryImg = product.images[0];
              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition hover:border-[var(--accent)] hover:shadow-lg"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--surface-muted)]">
                    {primaryImg ? (
                      <Image
                        src={resolveMediaUrl(primaryImg.url)}
                        alt={primaryImg.alt[locale]}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-contain p-4 transition duration-300 group-hover:scale-105"
                        placeholder={primaryImg.blurDataURL ? 'blur' : 'empty'}
                        blurDataURL={primaryImg.blurDataURL}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[var(--fg-muted)]">
                        Ortopèdia Soler
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    {product.brand && (
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                        {product.brand}
                      </span>
                    )}
                    <h2 className="mt-1 text-lg font-bold text-[var(--fg)]">
                      {product.name[locale]}
                    </h2>
                    <p className="mt-2 line-clamp-2 flex-1 text-sm text-[var(--fg-muted)]">
                      {product.shortDescription[locale] || product.description[locale]}
                    </p>

                    <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4">
                      <span className="text-sm font-semibold text-[var(--fg-muted)]">
                        {product.price.displayMode === 'price' && product.price.amount !== null
                          ? `${product.price.amount.toFixed(2)} €`
                          : t('quoteOnly')}
                      </span>
                      <Link
                        href={`/${locale}/producte/${product.slugs[locale]}`}
                        className="inline-flex min-h-11 items-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
                      >
                        {t('viewProduct')}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {remaining > 0 && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                className="inline-flex min-h-12 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {t('showMore', { remaining })}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
