'use client';

import { ArrowUpDown, Camera, Search, SlidersHorizontal, X } from 'lucide-react';
import MiniSearch from 'minisearch';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Category, Locale, Product, ProductImage } from '@/lib/catalog/schema';
import { resolveMediaUrl } from '@/lib/media-url';

interface CatalogBrowserProps {
  locale: Locale;
  products: Product[];
  categories: Category[];
}

type SortOption = 'relevance' | 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc';

const PAGE_SIZE = 24;
const SIZE_VARIANT_REGEX = /-(large|thickbox|home|medium|small|cart)\//i;

const FALLBACK_PARENT_MAP: Record<string, string> = {
  'cat-13': 'cat-2',
  'cat-14': 'cat-2',
  'cat-15': 'cat-2',
  'cat-16': 'cat-2',
  'cat-18': 'cat-2',
  'cat-19': 'cat-2',
  'cat-20': 'cat-3',
  'cat-21': 'cat-3',
  'cat-22': 'cat-3',
  'cat-23': 'cat-3',
  'cat-24': 'cat-3',
  'cat-25': 'cat-4',
  'cat-26': 'cat-4',
  'cat-27': 'cat-4',
  'cat-28': 'cat-4',
  'cat-29': 'cat-4',
  'cat-37': 'cat-4',
  'cat-30': 'cat-8',
  'cat-31': 'cat-8',
  'cat-32': 'cat-8',
  'cat-41': 'cat-8',
};

function normalizeTerm(term: string): string {
  return term
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatCategoryName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) return trimmed;
  if (trimmed === trimmed.toUpperCase() && trimmed !== trimmed.toLowerCase()) {
    const lower = trimmed.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
  return trimmed;
}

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

function parseSortParam(raw: string | null, allowPriceSort: boolean): SortOption {
  if (raw === 'name-asc' || raw === 'name-desc') return raw;
  if (allowPriceSort && (raw === 'price-asc' || raw === 'price-desc')) return raw;
  return 'relevance';
}

export function CatalogBrowser({
  locale,
  products,
  categories,
}: CatalogBrowserProps) {
  const t = useTranslations('catalog');
  const searchParams = useSearchParams();

  const hasAnyPrices = useMemo(
    () => products.some((p) => p.price.displayMode === 'price' && p.price.amount !== null),
    [products]
  );

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const getParentId = useCallback(
    (cat: Category): string | null => {
      const candidate = cat.parentId ?? FALLBACK_PARENT_MAP[cat.id] ?? null;
      return candidate && categoryById.has(candidate) ? candidate : null;
    },
    [categoryById]
  );

  const validateCategoryParam = useCallback(
    (rawCat: string | null): string => {
      if (rawCat && categoryById.has(rawCat)) return rawCat;
      return 'all';
    },
    [categoryById]
  );

  const brands = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.brand?.trim()) set.add(p.brand.trim());
    }
    return [...set].sort((a, b) => a.localeCompare(b, locale));
  }, [products, locale]);

  const validateBrandParam = useCallback(
    (rawBrand: string | null): string => {
      if (rawBrand && brands.includes(rawBrand)) return rawBrand;
      return 'all';
    },
    [brands]
  );

  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const [selectedCategory, setSelectedCategory] = useState(() =>
    validateCategoryParam(searchParams.get('cat'))
  );
  const [selectedBrand, setSelectedBrand] = useState(() =>
    validateBrandParam(searchParams.get('brand'))
  );
  const [sortBy, setSortBy] = useState<SortOption>(() =>
    parseSortParam(searchParams.get('sort'), hasAnyPrices)
  );
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const lastWrittenSearchRef = useRef<string | null>(null);
  const queryUrlTimerRef = useRef<number | null>(null);

  // Sync state when URL searchParams change externally (header links, browser back/forward)
  useEffect(() => {
    const currentParamsStr = searchParams.toString();
    const actualWindowQs =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).toString()
        : currentParamsStr;

    if (
      lastWrittenSearchRef.current !== null &&
      (currentParamsStr === lastWrittenSearchRef.current ||
        actualWindowQs === lastWrittenSearchRef.current)
    ) {
      return;
    }
    lastWrittenSearchRef.current = currentParamsStr;

    const nextQ = searchParams.get('q') ?? '';
    const nextCat = validateCategoryParam(searchParams.get('cat'));
    const nextBrand = validateBrandParam(searchParams.get('brand'));
    const nextSort = parseSortParam(searchParams.get('sort'), hasAnyPrices);

    setQuery(nextQ);
    setSelectedCategory(nextCat);
    setSelectedBrand(nextBrand);
    setSortBy(nextSort);
    setVisibleLimit(PAGE_SIZE);
  }, [searchParams, validateCategoryParam, validateBrandParam, hasAnyPrices]);

  const writeUrlParams = useCallback(
    (next: { q: string; cat: string; brand: string; sort: SortOption }) => {
      if (queryUrlTimerRef.current !== null) {
        window.clearTimeout(queryUrlTimerRef.current);
        queryUrlTimerRef.current = null;
      }
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams();
      const trimmedQ = next.q.trim();
      if (trimmedQ) params.set('q', trimmedQ);
      if (next.cat !== 'all') params.set('cat', next.cat);
      if (next.brand !== 'all') params.set('brand', next.brand);
      if (next.sort !== 'relevance') params.set('sort', next.sort);

      const qs = params.toString();
      lastWrittenSearchRef.current = qs;
      const targetUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
      window.history.replaceState(null, '', targetUrl);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (queryUrlTimerRef.current !== null) {
        window.clearTimeout(queryUrlTimerRef.current);
      }
    };
  }, []);

  // Category tree & counts
  const {
    topCategories,
    childrenByParent,
    expandedCategorySet,
    categoryCounts,
    duplicateNames,
  } = useMemo(() => {
    const childrenMap = new Map<string, Category[]>();
    const roots: Category[] = [];
    const nameFrequency = new Map<string, number>();

    for (const cat of categories) {
      const displayName = formatCategoryName(cat.name[locale]).toLowerCase();
      nameFrequency.set(displayName, (nameFrequency.get(displayName) ?? 0) + 1);

      const pid = getParentId(cat);
      if (pid) {
        const list = childrenMap.get(pid) ?? [];
        list.push(cat);
        childrenMap.set(pid, list);
      } else {
        roots.push(cat);
      }
    }

    const dupSet = new Set<string>();
    for (const [name, count] of nameFrequency.entries()) {
      if (count > 1) dupSet.add(name);
    }

    const expanded = new Map<string, Set<string>>();
    const collectIds = (catId: string, acc: Set<string>) => {
      if (acc.has(catId)) return;
      acc.add(catId);
      const children = childrenMap.get(catId) ?? [];
      for (const child of children) {
        collectIds(child.id, acc);
      }
    };

    for (const cat of categories) {
      const idSet = new Set<string>();
      collectIds(cat.id, idSet);
      expanded.set(cat.id, idSet);
    }

    const counts = new Map<string, number>();
    for (const cat of categories) {
      const targetIds = expanded.get(cat.id) ?? new Set([cat.id]);
      let count = 0;
      for (const p of products) {
        if (
          targetIds.has(p.categoryId) ||
          p.subcategoryIds.some((subId) => targetIds.has(subId))
        ) {
          count++;
        }
      }
      counts.set(cat.id, count);
    }

    return {
      topCategories: roots.filter((c) => (counts.get(c.id) ?? 0) > 0),
      childrenByParent: childrenMap,
      expandedCategorySet: expanded,
      categoryCounts: counts,
      duplicateNames: dupSet,
    };
  }, [categories, products, locale, getParentId]);

  const getCategoryDisplayName = useCallback(
    (cat: Category, includeParentIfDuplicate = true): string => {
      const baseName = formatCategoryName(cat.name[locale]);
      if (!includeParentIfDuplicate) return baseName;
      const pid = getParentId(cat);
      if (pid && duplicateNames.has(baseName.toLowerCase())) {
        const parent = categoryById.get(pid);
        if (parent) {
          return `${formatCategoryName(parent.name[locale])} · ${baseName}`;
        }
      }
      return baseName;
    },
    [locale, getParentId, duplicateNames, categoryById]
  );

  // Resolve the active parent group (for showing subcategory pills)
  const activeParentCategory = useMemo(() => {
    if (selectedCategory === 'all') return null;
    const active = categoryById.get(selectedCategory);
    if (!active) return null;
    const pid = getParentId(active);
    if (pid) return categoryById.get(pid) ?? null;
    return (childrenByParent.get(active.id)?.length ?? 0) > 0 ? active : null;
  }, [selectedCategory, categoryById, getParentId, childrenByParent]);

  const activeSubcategories = useMemo(() => {
    if (!activeParentCategory) return [];
    return (childrenByParent.get(activeParentCategory.id) ?? []).filter(
      (c) => (categoryCounts.get(c.id) ?? 0) > 0
    );
  }, [activeParentCategory, childrenByParent, categoryCounts]);

  const miniSearch = useMemo(() => {
    const ms = new MiniSearch({
      fields: ['name', 'shortDescription', 'description', 'brand', 'categoryText'],
      storeFields: ['id'],
      processTerm: (term) => {
        const normalized = normalizeTerm(term);
        return normalized.length > 0 ? normalized : null;
      },
      searchOptions: {
        boost: { name: 4, brand: 2.5, categoryText: 2, shortDescription: 1.5, description: 1 },
        fuzzy: 0.2,
        prefix: true,
      },
    });
    ms.addAll(
      products.map((p) => {
        const catNames = [p.categoryId, ...p.subcategoryIds]
          .map((cid) => categoryById.get(cid))
          .filter((c): c is Category => Boolean(c))
          .map((c) => formatCategoryName(c.name[locale]))
          .join(' ');
        return {
          id: p.id,
          name: p.name[locale],
          shortDescription: p.shortDescription[locale],
          description: p.description[locale],
          brand: p.brand ?? '',
          categoryText: catNames,
        };
      })
    );
    return ms;
  }, [products, locale, categoryById]);

  const filtered = useMemo(() => {
    let list = products;

    if (selectedCategory !== 'all') {
      const targetIds = expandedCategorySet.get(selectedCategory) ?? new Set([selectedCategory]);
      list = list.filter(
        (p) =>
          targetIds.has(p.categoryId) ||
          p.subcategoryIds.some((subId) => targetIds.has(subId))
      );
    }

    if (selectedBrand !== 'all') {
      list = list.filter((p) => p.brand?.trim() === selectedBrand);
    }

    const trimmedQuery = query.trim();
    const scoreMap = new Map<string, number>();
    if (trimmedQuery.length > 0) {
      const results = miniSearch.search(trimmedQuery);
      for (const hit of results) {
        scoreMap.set(String(hit.id), hit.score);
      }
      list = list.filter((p) => scoreMap.has(p.id));
    }

    const sorted = [...list];
    if (sortBy === 'name-asc') {
      sorted.sort((a, b) => a.name[locale].localeCompare(b.name[locale], locale));
    } else if (sortBy === 'name-desc') {
      sorted.sort((a, b) => b.name[locale].localeCompare(a.name[locale], locale));
    } else if (sortBy === 'price-asc') {
      sorted.sort((a, b) => {
        const pa = a.price.displayMode === 'price' && a.price.amount !== null ? a.price.amount : Number.POSITIVE_INFINITY;
        const pb = b.price.displayMode === 'price' && b.price.amount !== null ? b.price.amount : Number.POSITIVE_INFINITY;
        return pa - pb;
      });
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => {
        const pa = a.price.displayMode === 'price' && a.price.amount !== null ? a.price.amount : -1;
        const pb = b.price.displayMode === 'price' && b.price.amount !== null ? b.price.amount : -1;
        return pb - pa;
      });
    } else if (trimmedQuery.length > 0) {
      sorted.sort((a, b) => {
        const diff = (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0);
        if (Math.abs(diff) > 0.001) return diff;
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return a.name[locale].localeCompare(b.name[locale], locale);
      });
    } else {
      sorted.sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return 0;
      });
    }

    return sorted;
  }, [
    products,
    selectedCategory,
    expandedCategorySet,
    selectedBrand,
    query,
    miniSearch,
    sortBy,
    locale,
  ]);

  const visibleProducts = filtered.slice(0, visibleLimit);
  const remaining = Math.max(0, filtered.length - visibleProducts.length);
  const hasActiveFilters =
    query.trim().length > 0 ||
    selectedCategory !== 'all' ||
    selectedBrand !== 'all' ||
    sortBy !== 'relevance';

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    setVisibleLimit(PAGE_SIZE);
    if (queryUrlTimerRef.current !== null) {
      window.clearTimeout(queryUrlTimerRef.current);
    }
    queryUrlTimerRef.current = window.setTimeout(() => {
      writeUrlParams({
        q: nextQuery,
        cat: selectedCategory,
        brand: selectedBrand,
        sort: sortBy,
      });
    }, 200);
  }

  function handleClearQuery() {
    if (queryUrlTimerRef.current !== null) {
      window.clearTimeout(queryUrlTimerRef.current);
    }
    setQuery('');
    setVisibleLimit(PAGE_SIZE);
    writeUrlParams({
      q: '',
      cat: selectedCategory,
      brand: selectedBrand,
      sort: sortBy,
    });
  }

  function handleCategoryChange(nextCategory: string) {
    setSelectedCategory(nextCategory);
    setVisibleLimit(PAGE_SIZE);
    writeUrlParams({
      q: query,
      cat: nextCategory,
      brand: selectedBrand,
      sort: sortBy,
    });
  }

  function handleBrandChange(nextBrand: string) {
    setSelectedBrand(nextBrand);
    setVisibleLimit(PAGE_SIZE);
    writeUrlParams({
      q: query,
      cat: selectedCategory,
      brand: nextBrand,
      sort: sortBy,
    });
  }

  function handleSortChange(nextSort: SortOption) {
    setSortBy(nextSort);
    setVisibleLimit(PAGE_SIZE);
    writeUrlParams({
      q: query,
      cat: selectedCategory,
      brand: selectedBrand,
      sort: nextSort,
    });
  }

  function resetFilters() {
    if (queryUrlTimerRef.current !== null) {
      window.clearTimeout(queryUrlTimerRef.current);
    }
    setQuery('');
    setSelectedCategory('all');
    setSelectedBrand('all');
    setSortBy('relevance');
    setVisibleLimit(PAGE_SIZE);
    writeUrlParams({ q: '', cat: 'all', brand: 'all', sort: 'relevance' });
  }

  const activeCategoryObj =
    selectedCategory !== 'all' ? categoryById.get(selectedCategory) ?? null : null;

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)] sm:p-6">
        <div className="grid gap-3 lg:grid-cols-12 lg:items-center">
          {/* Search input */}
          <div className="relative lg:col-span-5">
            <label htmlFor="catalog-search" className="sr-only">
              {t('searchPlaceholder')}
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--fg-muted)]"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              type="text"
              role="searchbox"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-11 pr-12 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] transition focus:border-[var(--accent)] focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={handleClearQuery}
                aria-label={t('clearSearch')}
                className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--fg-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--fg)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Hierarchical Category select */}
          <div className={brands.length > 0 ? 'lg:col-span-3' : 'lg:col-span-4'}>
            <label htmlFor="catalog-category-select" className="sr-only">
              {t('allCategories')}
            </label>
            <div className="relative">
              <SlidersHorizontal
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]"
                aria-hidden="true"
              />
              <select
                id="catalog-category-select"
                value={selectedCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
                aria-label={t('allCategories')}
                className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-10 pr-4 text-sm font-medium text-[var(--fg)] transition focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">
                  {t('allCategories')} ({products.length})
                </option>
                {topCategories.map((root) => {
                  const children = (childrenByParent.get(root.id) ?? []).filter(
                    (c) => (categoryCounts.get(c.id) ?? 0) > 0
                  );
                  const rootLabel = `${formatCategoryName(root.name[locale])} (${categoryCounts.get(root.id) ?? 0})`;
                  if (children.length === 0) {
                    return (
                      <option key={root.id} value={root.id}>
                        {rootLabel}
                      </option>
                    );
                  }
                  return (
                    <optgroup key={root.id} label={formatCategoryName(root.name[locale])}>
                      <option value={root.id}>{rootLabel}</option>
                      {children.map((child) => (
                        <option key={child.id} value={child.id}>
                          {formatCategoryName(child.name[locale])} ({categoryCounts.get(child.id) ?? 0})
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>
          </div>

          {/* Brand select (rendered only when brands exist) */}
          {brands.length > 0 && (
            <div className="lg:col-span-2">
              <label htmlFor="catalog-brand-select" className="sr-only">
                {t('allBrands')}
              </label>
              <select
                id="catalog-brand-select"
                value={selectedBrand}
                onChange={(e) => handleBrandChange(e.target.value)}
                aria-label={t('allBrands')}
                className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 text-sm font-medium text-[var(--fg)] transition focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">{t('allBrands')}</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Sort select */}
          <div className={brands.length > 0 ? 'lg:col-span-2' : 'lg:col-span-3'}>
            <label htmlFor="catalog-sort-select" className="sr-only">
              {t('sortLabel')}
            </label>
            <div className="relative">
              <ArrowUpDown
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]"
                aria-hidden="true"
              />
              <select
                id="catalog-sort-select"
                value={sortBy}
                onChange={(e) => handleSortChange(e.target.value as SortOption)}
                aria-label={t('sortLabel')}
                className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-10 pr-4 text-sm font-medium text-[var(--fg)] transition focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="relevance">{t('sortRelevance')}</option>
                <option value="name-asc">{t('sortNameAsc')}</option>
                <option value="name-desc">{t('sortNameDesc')}</option>
                {hasAnyPrices && (
                  <>
                    <option value="price-asc">{t('sortPriceAsc')}</option>
                    <option value="price-desc">{t('sortPriceDesc')}</option>
                  </>
                )}
              </select>
            </div>
          </div>
        </div>

        {/* Main category pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            aria-pressed={selectedCategory === 'all'}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-[var(--shadow-sm)]'
                : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)]'
            }`}
          >
            <span>{t('allCategories')}</span>
            <span className="tabular-nums opacity-80">({products.length})</span>
          </button>

          {topCategories.map((c) => {
            const count = categoryCounts.get(c.id) ?? 0;
            const active =
              selectedCategory === c.id || activeParentCategory?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleCategoryChange(selectedCategory === c.id ? 'all' : c.id)}
                aria-pressed={active}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-[var(--shadow-sm)]'
                    : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)]'
                }`}
              >
                <span>{formatCategoryName(c.name[locale])}</span>
                <span className="tabular-nums opacity-80">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Subcategory pills when a parent family with children is active */}
        {activeParentCategory && activeSubcategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
            <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[var(--fg-muted)]">
              {t('subcategoriesLabel')}:
            </span>
            <button
              type="button"
              onClick={() => handleCategoryChange(activeParentCategory.id)}
              aria-pressed={selectedCategory === activeParentCategory.id}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
                selectedCategory === activeParentCategory.id
                  ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)]'
              }`}
            >
              <span>{t('allCategories')}</span>
              <span className="tabular-nums">
                ({categoryCounts.get(activeParentCategory.id) ?? 0})
              </span>
            </button>
            {activeSubcategories.map((sub) => {
              const active = selectedCategory === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() =>
                    handleCategoryChange(active ? activeParentCategory.id : sub.id)
                  }
                  aria-pressed={active}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
                    active
                      ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)]'
                  }`}
                >
                  <span>{formatCategoryName(sub.name[locale])}</span>
                  <span className="tabular-nums">({categoryCounts.get(sub.id) ?? 0})</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active filter summary + reset */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
            {query.trim().length > 0 && (
              <button
                type="button"
                onClick={handleClearQuery}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] transition hover:opacity-85"
              >
                <span>&ldquo;{query.trim()}&rdquo;</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {activeCategoryObj && (
              <button
                type="button"
                onClick={() => handleCategoryChange('all')}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] transition hover:opacity-85"
              >
                <span>{getCategoryDisplayName(activeCategoryObj)}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {selectedBrand !== 'all' && (
              <button
                type="button"
                onClick={() => handleBrandChange('all')}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] transition hover:opacity-85"
              >
                <span>{selectedBrand}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[var(--accent)] hover:underline"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              {t('clearFilters')}
            </button>
          </div>
        )}
      </div>

      <p
        aria-live="polite"
        className="tabular-nums text-sm font-semibold text-[var(--fg-muted)]"
      >
        {t('resultsCount', { count: filtered.length })}
      </p>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center shadow-[var(--shadow-sm)]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Search className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-5 text-xl font-bold text-[var(--fg)]">{t('noResults')}</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--fg-muted)]">
            {t('noResultsHint')}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                {t('clearFilters')}
              </button>
            )}
            <Link
              href={`/${locale}/contacte`}
              className="inline-flex min-h-12 items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-5 text-sm font-bold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              {t('consultTeamCta')}
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((product) => {
              const dedupedImages = dedupProductImages(product.images);
              const primaryImg = dedupedImages[0];
              const productCat = categoryById.get(product.categoryId);
              const productHref = `/${locale}/producte/${product.slugs[locale]}`;

              return (
                <article
                  key={product.id}
                  className="clinical-card group flex flex-col overflow-hidden rounded-2xl"
                >
                  <Link
                    href={productHref}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="relative block aspect-[4/3] w-full overflow-hidden bg-[var(--surface-muted)]"
                  >
                    {primaryImg ? (
                      <Image
                        src={resolveMediaUrl(primaryImg.url)}
                        alt={primaryImg.alt[locale] || product.name[locale]}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-contain p-4 transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                        placeholder={primaryImg.blurDataURL ? 'blur' : 'empty'}
                        blurDataURL={primaryImg.blurDataURL}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[var(--fg-muted)]">
                        Ortopèdia Soler
                      </div>
                    )}

                    {dedupedImages.length > 1 && (
                      <span className="tabular-nums absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] shadow-[var(--shadow-sm)]">
                        <Camera className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                        {t('photosCount', { count: dedupedImages.length })}
                      </span>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      {productCat && (
                        <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                          {getCategoryDisplayName(productCat)}
                        </span>
                      )}
                      {product.brand && (
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                          {product.brand}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2.5 text-lg font-bold leading-snug text-[var(--fg)]">
                      <Link
                        href={productHref}
                        className="transition-colors hover:text-[var(--accent)]"
                      >
                        {product.name[locale]}
                      </Link>
                    </h2>

                    <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-[var(--fg-muted)]">
                      {product.shortDescription[locale] || product.description[locale]}
                    </p>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                      <span className="tabular-nums text-xs font-semibold text-[var(--fg-muted)]">
                        {product.price.displayMode === 'price' && product.price.amount !== null
                          ? `${product.price.amount.toFixed(2)} €`
                          : t('quoteOnly')}
                      </span>
                      <Link
                        href={productHref}
                        className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)]"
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
                className="tabular-nums inline-flex min-h-12 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-bold text-[var(--fg)] shadow-[var(--shadow-sm)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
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
