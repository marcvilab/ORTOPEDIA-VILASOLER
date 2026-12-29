import { z } from 'zod';

export const LOCALES = ['ca', 'es', 'en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];

export const LocalizedTextSchema = z.object({
  ca: z.string(),
  es: z.string(),
  en: z.string(),
  fr: z.string(),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const ProductStatusSchema = z.enum(['active', 'pending_removal', 'archived']);
export type ProductStatus = z.infer<typeof ProductStatusSchema>;

export const TranslationStatusSchema = z.enum([
  'source',
  'machine',
  'reviewed',
  'locked',
  'stale',
]);
export type TranslationStatus = z.infer<typeof TranslationStatusSchema>;

export const TranslationMetaSchema = z.object({
  status: TranslationStatusSchema,
  sourceLocale: z.enum(['ca', 'es']),
  sourceHash: z.string().min(1),
  glossaryVersion: z.string().min(1),
  provider: z.string().optional(),
  updatedAt: z.string(),
  reviewRequired: z.boolean(),
});
export type TranslationMeta = z.infer<typeof TranslationMetaSchema>;

export const ProductImageSchema = z.object({
  id: z.string().min(1),
  sourceUrl: z.string().url(),
  storageKey: z.string().min(1),
  url: z.string().min(1),
  sha256: z.string().min(1),
  mimeType: z.enum(['image/webp', 'image/avif', 'image/jpeg', 'image/png']),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  blurDataURL: z.string().optional(),
  alt: LocalizedTextSchema,
  isPrimary: z.boolean(),
});
export type ProductImage = z.infer<typeof ProductImageSchema>;

export const ProductSpecSchema = z.object({
  key: z.string().min(1),
  label: LocalizedTextSchema,
  value: LocalizedTextSchema,
  unit: z.string().optional(),
});
export type ProductSpec = z.infer<typeof ProductSpecSchema>;

export const ProductPriceSchema = z.object({
  amount: z.number().nonnegative().nullable(),
  currency: z.literal('EUR'),
  vatIncluded: z.boolean().nullable(),
  displayMode: z.enum(['price', 'quote_only', 'hidden']),
});
export type ProductPrice = z.infer<typeof ProductPriceSchema>;

export const ProductSchema = z.object({
  id: z.string().min(1),
  source: z.object({
    canonicalUrlCa: z.string().url(),
    canonicalUrlEs: z.string().url().optional(),
    sourceSku: z.string().optional(),
    cmsId: z.string().optional(),
  }),
  slugs: LocalizedTextSchema,
  legacySlugs: z
    .object({
      ca: z.array(z.string()).optional(),
      es: z.array(z.string()).optional(),
      en: z.array(z.string()).optional(),
      fr: z.array(z.string()).optional(),
    })
    .optional(),
  categoryId: z.string().min(1),
  subcategoryIds: z.array(z.string()),
  brand: z.string().optional(),
  name: LocalizedTextSchema,
  shortDescription: LocalizedTextSchema,
  description: LocalizedTextSchema,
  specs: z.array(ProductSpecSchema),
  price: ProductPriceSchema,
  availability: z.enum(['in_stock', 'out_of_stock', 'on_order', 'unknown']),
  medical: z.object({
    isMedicalDevice: z.union([z.boolean(), z.literal('unknown')]),
    requiresPrescription: z.union([z.boolean(), z.literal('unknown')]),
    ceMarked: z.union([z.boolean(), z.literal('unknown')]),
    publicCatalogCode: z.string().optional(),
  }),
  images: z.array(ProductImageSchema),
  featured: z.boolean(),
  isHidden: z.boolean(),
  seo: z.object({
    title: LocalizedTextSchema,
    description: LocalizedTextSchema,
  }),
  syncMeta: z.object({
    contentHash: z.string().min(1),
    firstSeenAt: z.string(),
    lastSeenAt: z.string(),
    lastChangedAt: z.string(),
    status: ProductStatusSchema,
    missingRuns: z.number().int().nonnegative(),
  }),
  translations: z.object({
    es: TranslationMetaSchema,
    en: TranslationMetaSchema,
    fr: TranslationMetaSchema,
  }),
});
export type Product = z.infer<typeof ProductSchema>;

export const CategorySchema = z.object({
  id: z.string().min(1),
  cmsId: z.string().optional(),
  parentId: z.string().nullable(),
  slugs: LocalizedTextSchema,
  name: LocalizedTextSchema,
  description: LocalizedTextSchema,
  sourceUrlCa: z.string().url(),
  sourceUrlEs: z.string().url().optional(),
  order: z.number().int().nonnegative(),
});
export type Category = z.infer<typeof CategorySchema>;

export const ClinicalServiceSchema = z.object({
  id: z.string().min(1),
  cmsId: z.string().optional(),
  slugs: LocalizedTextSchema,
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  body: LocalizedTextSchema,
  sourceUrlCa: z.string().url(),
  sourceUrlEs: z.string().url().optional(),
  highlights: z.array(LocalizedTextSchema),
  syncMeta: z.object({
    contentHash: z.string().min(1),
    lastSeenAt: z.string(),
    lastChangedAt: z.string(),
  }),
  translations: z.object({
    es: TranslationMetaSchema,
    en: TranslationMetaSchema,
    fr: TranslationMetaSchema,
  }),
});
export type ClinicalService = z.infer<typeof ClinicalServiceSchema>;

export const SyncManifestSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  runId: z.string().min(1),
  generatedAt: z.string(),
  lastSuccessfulSyncAt: z.string(),
  sourceBaseUrl: z.string().url(),
  glossaryVersion: z.string().min(1),
  counts: z.object({
    totalActive: z.number().int().nonnegative(),
    pendingRemoval: z.number().int().nonnegative(),
    archived: z.number().int().nonnegative(),
    categories: z.number().int().nonnegative(),
    services: z.number().int().nonnegative(),
  }),
  checksum: z.string().min(1),
});
export type SyncManifest = z.infer<typeof SyncManifestSchema>;

export const GlossaryFileSchema = z.object({
  version: z.string().min(1),
  doNotTranslate: z.array(z.string()),
  terms: z.array(
    z.object({
      ca: z.string(),
      es: z.string(),
      en: z.string(),
      fr: z.string(),
    })
  ),
});
export type GlossaryFile = z.infer<typeof GlossaryFileSchema>;
