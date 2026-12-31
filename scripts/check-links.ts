import fs from 'node:fs/promises';
import path from 'node:path';
import {
  Category,
  CategorySchema,
  ClinicalService,
  ClinicalServiceSchema,
  Locale,
  LOCALES,
  Product,
  ProductSchema,
} from '../src/lib/catalog/schema';
import { NewsArticle, NewsCollectionSchema } from '../src/lib/news/schema';

const VALID_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VALID_ID_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VALID_INTERNAL_URL_REGEX = /^\/(ca|es|en|fr)(?:\/[a-z0-9-]+)*(?:\?cat=[a-z0-9-]+)?$/;
const VALID_MEDIA_PATH_REGEX = /^\/media\/[a-zA-Z0-9][a-zA-Z0-9/_\-.]*$/;

const STATIC_ROUTES = [
  '',
  '/cataleg',
  '/serveis',
  '/novetats',
  '/nosaltres',
  '/contacte',
  '/avis-legal',
  '/privacitat',
  '/cookies',
  '/accessibilitat',
] as const;

export interface CheckLinksResult {
  productsChecked: number;
  categoriesChecked: number;
  internalUrlsChecked: number;
  imagesChecked: number;
  reciprocalPairsChecked: number;
  errors: string[];
}

function validateSlug(slug: string): string | null {
  if (!slug) return 'slug is empty';
  if (/\s/.test(slug)) return `slug "${slug}" contains whitespace`;
  if (!VALID_SLUG_REGEX.test(slug)) {
    return `slug "${slug}" contains illegal characters (allowed: lowercase a-z, 0-9, single hyphens)`;
  }
  return null;
}

function validateInternalUrl(url: string): string | null {
  if (!url) return 'internal URL is empty';
  if (/\s/.test(url)) return `internal URL "${url}" contains whitespace`;
  if (url.includes('//')) return `internal URL "${url}" contains double slashes`;
  if (!VALID_INTERNAL_URL_REGEX.test(url)) {
    return `internal URL "${url}" has invalid format or illegal characters`;
  }
  return null;
}

export async function runLinkChecks(root = process.cwd()): Promise<CheckLinksResult> {
  const errors: string[] = [];
  const generatedDir = path.join(root, 'data', 'generated');
  const publicDir = path.join(root, 'public');
  const mediaRootDir = path.resolve(publicDir, 'media');

  let products: Product[] = [];
  let categories: Category[] = [];

  try {
    const catalogRaw = JSON.parse(
      await fs.readFile(path.join(generatedDir, 'catalog.json'), 'utf8')
    );
    products = ProductSchema.array().parse(catalogRaw);
  } catch (err) {
    errors.push(
      `Failed to read or validate data/generated/catalog.json: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  try {
    const categoriesRaw = JSON.parse(
      await fs.readFile(path.join(generatedDir, 'categories.json'), 'utf8')
    );
    categories = CategorySchema.array().parse(categoriesRaw);
  } catch (err) {
    errors.push(
      `Failed to read or validate data/generated/categories.json: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  let internalUrlsChecked = 0;
  let imagesChecked = 0;
  let reciprocalPairsChecked = 0;

  // 1. Validate static internal URLs across all 4 locales
  for (const locale of LOCALES) {
    for (const route of STATIC_ROUTES) {
      const url = `/${locale}${route}`;
      internalUrlsChecked++;
      const urlErr = validateInternalUrl(url);
      if (urlErr) {
        errors.push(`Static route error (${url}): ${urlErr}`);
      }
    }
  }

  // 2. Validate category slugs, generated category URLs, uniqueness & 4-locale reciprocity
  const categorySlugMap: Record<Locale, Map<string, string>> = {
    ca: new Map(),
    es: new Map(),
    en: new Map(),
    fr: new Map(),
  };

  for (const category of categories) {
    if (!VALID_ID_REGEX.test(category.id)) {
      errors.push(`Category ${category.id}: invalid category id characters`);
    }

    for (const locale of LOCALES) {
      const slug = category.slugs[locale];
      const slugErr = validateSlug(slug);
      if (slugErr) {
        errors.push(`Category ${category.id} [${locale}]: ${slugErr}`);
      } else {
        const existingId = categorySlugMap[locale].get(slug);
        if (existingId && existingId !== category.id) {
          errors.push(
            `Duplicate category slug "${slug}" in locale "${locale}" (categories ${existingId} and ${category.id})`
          );
        }
        categorySlugMap[locale].set(slug, category.id);
      }

      const catFilterUrl = `/${locale}/cataleg?cat=${category.id}`;
      internalUrlsChecked++;
      const filterErr = validateInternalUrl(catFilterUrl);
      if (filterErr) {
        errors.push(`Category ${category.id} [${locale}] URL error: ${filterErr}`);
      }
    }

    // Reciprocity across the 4 locales for categories
    for (const locA of LOCALES) {
      const slugA = category.slugs[locA];
      for (const locB of LOCALES) {
        if (locA === locB) continue;
        reciprocalPairsChecked++;
        const slugB = category.slugs[locB];
        const resolvedA = categorySlugMap[locA].get(slugA);
        const resolvedB = categorySlugMap[locB].get(slugB);
        if (!slugA || !slugB || resolvedA !== category.id || resolvedB !== category.id) {
          errors.push(
            `Category ${category.id} failed slug reciprocity between "${locA}" (${slugA}) and "${locB}" (${slugB})`
          );
        }
      }
    }
  }

  // 3. Validate product slugs, generated URLs, uniqueness, 4-locale reciprocity & /media/... files
  const productSlugMap: Record<Locale, Map<string, string>> = {
    ca: new Map(),
    es: new Map(),
    en: new Map(),
    fr: new Map(),
  };

  for (const product of products) {
    for (const locale of LOCALES) {
      const slug = product.slugs[locale];
      const slugErr = validateSlug(slug);
      if (slugErr) {
        errors.push(`Product ${product.id} [${locale}]: ${slugErr}`);
      } else {
        const existingId = productSlugMap[locale].get(slug);
        if (existingId && existingId !== product.id) {
          errors.push(
            `Duplicate product slug "${slug}" in locale "${locale}" (products ${existingId} and ${product.id})`
          );
        }
        productSlugMap[locale].set(slug, product.id);

        const productUrl = `/${locale}/producte/${slug}`;
        internalUrlsChecked++;
        const urlErr = validateInternalUrl(productUrl);
        if (urlErr) {
          errors.push(`Product ${product.id} [${locale}] URL error: ${urlErr}`);
        }
      }

      const legacyList = product.legacySlugs?.[locale] ?? [];
      for (const legacySlug of legacyList) {
        const legacyErr = validateSlug(legacySlug);
        if (legacyErr) {
          errors.push(`Product ${product.id} [${locale}] legacySlug error: ${legacyErr}`);
        } else {
          const legacyUrl = `/${locale}/producte/${legacySlug}`;
          internalUrlsChecked++;
          const urlErr = validateInternalUrl(legacyUrl);
          if (urlErr) {
            errors.push(`Product ${product.id} [${locale}] legacy URL error: ${urlErr}`);
          }
        }
      }
    }

    // Verify all product images have valid /media/... paths and exist in public/
    for (const img of product.images) {
      imagesChecked++;
      if (!img.url.startsWith('/media/')) {
        errors.push(
          `Product ${product.id} image ${img.id}: path "${img.url}" must start with "/media/"`
        );
        continue;
      }
      if (/\s/.test(img.url) || img.url.includes('..') || !VALID_MEDIA_PATH_REGEX.test(img.url)) {
        errors.push(
          `Product ${product.id} image ${img.id}: invalid media path "${img.url}" (spaces or illegal characters)`
        );
        continue;
      }

      const diskPath = path.resolve(publicDir, img.url.replace(/^\/+/, ''));
      if (!diskPath.startsWith(mediaRootDir + path.sep)) {
        errors.push(
          `Product ${product.id} image ${img.id}: resolved path "${diskPath}" escapes public/media/`
        );
        continue;
      }

      try {
        const stat = await fs.stat(diskPath);
        if (!stat.isFile() || stat.size === 0) {
          errors.push(
            `Product ${product.id} image ${img.id}: "${diskPath}" is not a non-empty file`
          );
        }
      } catch {
        errors.push(
          `Product ${product.id} image ${img.id}: missing local file at public${img.url}`
        );
      }
    }
  }

  // Check 4-locale slug reciprocity & legacy slug collision for all products
  for (const product of products) {
    for (const locA of LOCALES) {
      const slugA = product.slugs[locA];
      for (const locB of LOCALES) {
        if (locA === locB) continue;
        reciprocalPairsChecked++;
        const slugB = product.slugs[locB];
        const ownerA = productSlugMap[locA].get(slugA);
        const ownerB = productSlugMap[locB].get(slugB);
        if (!slugA || !slugB || ownerA !== product.id || ownerB !== product.id) {
          errors.push(
            `Product ${product.id} failed slug reciprocity between "${locA}" (${slugA}) and "${locB}" (${slugB})`
          );
        }
      }

      const legacyList = product.legacySlugs?.[locA] ?? [];
      for (const legacySlug of legacyList) {
        const activeOwner = productSlugMap[locA].get(legacySlug);
        if (activeOwner && activeOwner !== product.id) {
          errors.push(
            `Product ${product.id} [${locA}] legacySlug "${legacySlug}" collides with active product ${activeOwner}`
          );
        }
      }
    }
  }

  // 4. Validate news articles slugs, 4-locale reciprocity & relatedServiceIds/relatedCategoryIds
  let services: ClinicalService[] = [];
  let articles: NewsArticle[] = [];

  try {
    const servicesRaw = JSON.parse(
      await fs.readFile(path.join(generatedDir, 'services.json'), 'utf8')
    );
    services = ClinicalServiceSchema.array().parse(servicesRaw);
  } catch (err) {
    errors.push(
      `Failed to read or validate data/generated/services.json: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  try {
    const newsPath = path.join(root, 'data', 'news', 'articles.json');
    const newsRaw = JSON.parse(await fs.readFile(newsPath, 'utf8'));
    articles = NewsCollectionSchema.parse(newsRaw);
  } catch (err) {
    errors.push(
      `Failed to read or validate data/news/articles.json: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  const serviceIdSet = new Set(services.map((s) => s.id));
  const categoryIdSet = new Set(categories.map((c) => c.id));
  const newsSlugMap: Record<Locale, Map<string, string>> = {
    ca: new Map(),
    es: new Map(),
    en: new Map(),
    fr: new Map(),
  };

  for (const article of articles) {
    for (const locale of LOCALES) {
      const slug = article.slugs[locale];
      const slugErr = validateSlug(slug);
      if (slugErr) {
        errors.push(`News ${article.id} [${locale}]: ${slugErr}`);
      } else {
        const existingId = newsSlugMap[locale].get(slug);
        if (existingId && existingId !== article.id) {
          errors.push(
            `Duplicate news slug "${slug}" in locale "${locale}" (articles ${existingId} and ${article.id})`
          );
        }
        newsSlugMap[locale].set(slug, article.id);

        const articleUrl = `/${locale}/novetats/${slug}`;
        internalUrlsChecked++;
        const urlErr = validateInternalUrl(articleUrl);
        if (urlErr) {
          errors.push(`News ${article.id} [${locale}] URL error: ${urlErr}`);
        }
      }
    }

    for (const svcId of article.relatedServiceIds ?? []) {
      if (!serviceIdSet.has(svcId)) {
        errors.push(`News ${article.id} references unknown serviceId "${svcId}"`);
      }
    }
    for (const catId of article.relatedCategoryIds ?? []) {
      if (!categoryIdSet.has(catId)) {
        errors.push(`News ${article.id} references unknown categoryId "${catId}"`);
      }
    }
  }

  for (const article of articles) {
    for (const locA of LOCALES) {
      for (const locB of LOCALES) {
        if (locA === locB) continue;
        reciprocalPairsChecked++;
        const ownerA = newsSlugMap[locA].get(article.slugs[locA]);
        const ownerB = newsSlugMap[locB].get(article.slugs[locB]);
        if (ownerA !== article.id || ownerB !== article.id) {
          errors.push(
            `News ${article.id} failed slug reciprocity between "${locA}" and "${locB}"`
          );
        }
      }
    }
  }

  return {
    productsChecked: products.length,
    categoriesChecked: categories.length,
    internalUrlsChecked,
    imagesChecked,
    reciprocalPairsChecked,
    errors,
  };
}

async function main() {
  const result = await runLinkChecks(process.cwd());

  console.log('=== Link & Slug Integrity Check Summary ===');
  console.log(`Products checked:        ${result.productsChecked}`);
  console.log(`Categories checked:      ${result.categoriesChecked}`);
  console.log(`Internal URLs checked:   ${result.internalUrlsChecked}`);
  console.log(`Image paths checked:     ${result.imagesChecked}`);
  console.log(`Reciprocity pairs (4x):  ${result.reciprocalPairsChecked}`);
  console.log(`Errors found:            ${result.errors.length}`);

  if (result.errors.length > 0) {
    console.error('\nErrors:');
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log('\nAll internal URLs, slugs, 4-locale reciprocities, and local media files are valid.');
  process.exit(0);
}

const isDirectRun =
  process.argv[1]?.endsWith('check-links.ts') || process.argv[1]?.endsWith('check-links.js');

if (isDirectRun) {
  main().catch((err) => {
    console.error('Fatal error running check-links:', err);
    process.exit(1);
  });
}
