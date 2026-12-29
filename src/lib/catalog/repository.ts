import fs from 'node:fs/promises';
import path from 'node:path';
import {
  Category,
  CategorySchema,
  ClinicalService,
  ClinicalServiceSchema,
  Locale,
  Product,
  ProductSchema,
  SyncManifest,
  SyncManifestSchema,
} from './schema';

const GENERATED_DIR = path.join(process.cwd(), 'data', 'generated');

async function readGeneratedJson<T>(filename: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(path.join(GENERATED_DIR, filename), 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function getActiveProducts(): Promise<Product[]> {
  const data = await readGeneratedJson<unknown>('catalog.json');
  if (!data) return [];
  const parsed = ProductSchema.array().parse(data);
  return parsed.filter((p) => p.syncMeta.status === 'active' && !p.isHidden);
}

export async function getFeaturedProducts(limit = 6): Promise<Product[]> {
  const products = await getActiveProducts();
  const featured = products.filter((p) => p.featured);
  return (featured.length > 0 ? featured : products).slice(0, limit);
}

export async function getProductBySlug(
  locale: Locale,
  slug: string
): Promise<{ product: Product; canonicalRedirectSlug?: string } | null> {
  const products = await getActiveProducts();
  const exact = products.find((p) => p.slugs[locale] === slug);
  if (exact) return { product: exact };

  const legacyMatch = products.find(
    (p) =>
      p.legacySlugs?.[locale]?.includes(slug) ||
      Object.values(p.slugs).includes(slug)
  );
  if (legacyMatch) {
    return {
      product: legacyMatch,
      canonicalRedirectSlug: legacyMatch.slugs[locale],
    };
  }
  return null;
}

export async function getCategories(): Promise<Category[]> {
  const data = await readGeneratedJson<unknown>('categories.json');
  if (!data) return [];
  return CategorySchema.array().parse(data).sort((a, b) => a.order - b.order);
}

export async function getClinicalServices(): Promise<ClinicalService[]> {
  const data = await readGeneratedJson<unknown>('services.json');
  if (!data) return [];
  return ClinicalServiceSchema.array().parse(data);
}

export async function getSyncManifest(): Promise<SyncManifest | null> {
  const data = await readGeneratedJson<unknown>('manifest.json');
  if (!data) return null;
  return SyncManifestSchema.parse(data);
}
