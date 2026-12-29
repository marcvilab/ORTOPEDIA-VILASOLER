import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  Category,
  CategorySchema,
  ClinicalService,
  ClinicalServiceSchema,
  Product,
  ProductSchema,
  SyncManifest,
  SyncManifestSchema,
} from '../../src/lib/catalog/schema';
import { slugify } from '../../src/lib/security/sanitize';
import {
  fetchSpanishProduct,
  fetchSpanishService,
  loadUrlMatchOverrides,
} from './matcher';
import { downloadAndOptimizeImages } from './media';
import { cleanCmsBodyText, PoliteFetcher, scrapeOrtopediaSoler } from './scraper';
import {
  hashSourceText,
  loadGlossary,
  loadTranslationCache,
  saveTranslationCache,
  TranslationPipeline,
} from './translate';

const MAX_DROP_RATIO = Number(process.env.SYNC_MAX_DROP_RATIO ?? 0.15);
const MAX_ERROR_RATIO = Number(process.env.SYNC_MAX_ERROR_RATIO ?? 0.2);
const MAX_BACKUPS = 14;

export function computeContentHash(payload: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function evaluateCircuitBreaker(params: {
  previousActiveCount: number;
  newScrapedCount: number;
  errorRatio: number;
}): { tripped: boolean; reason?: string } {
  if (params.errorRatio > MAX_ERROR_RATIO) {
    return {
      tripped: true,
      reason: `Error ratio ${(params.errorRatio * 100).toFixed(1)}% exceeds max ${(MAX_ERROR_RATIO * 100).toFixed(1)}%`,
    };
  }
  if (params.newScrapedCount === 0) {
    return { tripped: true, reason: 'Scraped 0 products from source' };
  }
  if (params.previousActiveCount > 10) {
    const dropRatio =
      (params.previousActiveCount - params.newScrapedCount) / params.previousActiveCount;
    if (dropRatio > MAX_DROP_RATIO) {
      return {
        tripped: true,
        reason: `Catalog drop ${(dropRatio * 100).toFixed(1)}% exceeds max ${(MAX_DROP_RATIO * 100).toFixed(1)}%`,
      };
    }
  }
  return { tripped: false };
}

async function readJsonSafe<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function createBackup(generatedDir: string, backupsDir: string, runId: string) {
  try {
    const entries = await fs.readdir(generatedDir);
    if (entries.length === 0) return;
    const dest = path.join(backupsDir, runId);
    await fs.mkdir(dest, { recursive: true });
    for (const file of entries) {
      if (file.endsWith('.json')) {
        await fs.copyFile(path.join(generatedDir, file), path.join(dest, file));
      }
    }
    const allBackups = (await fs.readdir(backupsDir)).sort();
    while (allBackups.length > MAX_BACKUPS) {
      const oldest = allBackups.shift()!;
      await fs.rm(path.join(backupsDir, oldest), { recursive: true, force: true });
    }
  } catch {
    // No existing generated dir yet
  }
}

async function sendWebhookAlert(level: 'CRITICAL' | 'WARNING' | 'INFO', message: string) {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `[Ortopèdia Soler Sync] [${level}] ${message}`,
      }),
    });
  } catch {
    // Best-effort alert
  }
}

async function main() {
  const root = process.cwd();
  const dataDir = path.join(root, 'data');
  const rawDir = path.join(dataDir, 'raw');
  const generatedDir = path.join(dataDir, 'generated');
  const stagingDir = path.join(dataDir, '.staging-sync');
  const backupsDir = path.join(dataDir, 'backups');
  const lockFile = path.join(dataDir, '.sync.lock');

  await fs.mkdir(rawDir, { recursive: true });
  await fs.mkdir(generatedDir, { recursive: true });
  await fs.mkdir(backupsDir, { recursive: true });

  // Concurrency lock
  try {
    await fs.writeFile(lockFile, String(process.pid), { flag: 'wx' });
  } catch {
    console.error('Another sync process is already running (.sync.lock exists).');
    process.exit(1);
  }

  const runId = new Date().toISOString().replace(/[:.]/g, '-');

  try {
    const existingCatalog = await readJsonSafe<Product[]>(
      path.join(generatedDir, 'catalog.json'),
      []
    );
    const previousActiveCount = existingCatalog.filter((p) => p.syncMeta.status === 'active').length;

    const useRaw = process.argv.includes('--from-raw');
    let scraped: Awaited<ReturnType<typeof scrapeOrtopediaSoler>>;
    if (useRaw) {
      console.log('1/5 Loading cached scrape from data/raw/latest-scrape.json...');
      const rawJson = await fs.readFile(path.join(rawDir, 'latest-scrape.json'), 'utf8');
      scraped = JSON.parse(rawJson);
    } else {
      console.log('1/5 Scraping ortopediasoler.cat...');
      scraped = await scrapeOrtopediaSoler();

      const cb = evaluateCircuitBreaker({
        previousActiveCount,
        newScrapedCount: scraped.products.length,
        errorRatio: scraped.stats.errorRatio,
      });

      if (cb.tripped) {
        await sendWebhookAlert('CRITICAL', `Circuit breaker tripped: ${cb.reason}`);
        throw new Error(`Circuit breaker tripped: ${cb.reason}`);
      }

      await fs.writeFile(
        path.join(rawDir, 'latest-scrape.json'),
        JSON.stringify(scraped, null, 2),
        'utf8'
      );
    }

    const glossary = await loadGlossary();
    const cache = await loadTranslationCache();
    const translator = new TranslationPipeline(glossary, cache);
    const urlOverrides = await loadUrlMatchOverrides();
    const productOverrides = await readJsonSafe<Record<string, Partial<Product>>>(
      path.join(dataDir, 'overrides', 'products.overrides.json'),
      {}
    );

    const fetcher = new PoliteFetcher({
      baseUrl: 'https://www.ortopediasoler.cat',
      minDelayMs: Number(process.env.SYNC_MIN_DELAY_MS ?? 400),
      maxConcurrency: 2,
      timeoutMs: 15000,
      maxRetries: 3,
    });

    const now = new Date().toISOString();
    const existingById = new Map(existingCatalog.map((p) => [p.id, p]));
    const seenIds = new Set<string>();
    const nextProducts: Product[] = [];

    console.log(`2/5 Processing ${scraped.products.length} products (ES match, images, i18n)...`);
    const CONCURRENCY = 4;
    let cursor = 0;
    let completed = 0;
    const processedProducts: Array<Product | undefined> = new Array(scraped.products.length);

    async function processOneProduct(idx: number) {
      const raw = scraped.products[idx]!;
      const id = raw.sourceSku ? slugify(raw.sourceSku) : `os-${raw.cmsId}`;
      seenIds.add(id);
      const prev = existingById.get(id);
      const workerFetcher = new PoliteFetcher({
        baseUrl: 'https://www.ortopediasoler.cat',
        minDelayMs: Number(process.env.SYNC_MIN_DELAY_MS ?? 100),
        maxConcurrency: 1,
        timeoutMs: 15000,
        maxRetries: 3,
      });
      const esData = await fetchSpanishProduct(workerFetcher, raw, urlOverrides);

      const nameEs = esData?.nameEs || (await translator.translateText({
        text: raw.nameCa,
        sourceLocale: 'ca',
        targetLocale: 'es',
        existingTranslation: prev?.name.es,
        existingMeta: prev?.translations.es,
      })).text;

      const nameEnRes = await translator.translateText({
        text: raw.nameCa,
        sourceLocale: 'ca',
        targetLocale: 'en',
        existingTranslation: prev?.name.en,
        existingMeta: prev?.translations.en,
      });
      const nameFrRes = await translator.translateText({
        text: raw.nameCa,
        sourceLocale: 'ca',
        targetLocale: 'fr',
        existingTranslation: prev?.name.fr,
        existingMeta: prev?.translations.fr,
      });

      const shortEs = esData?.shortDescriptionEs || (await translator.translateText({
        text: raw.shortDescriptionCa,
        sourceLocale: 'ca',
        targetLocale: 'es',
      })).text;
      const shortEn = (await translator.translateText({
        text: raw.shortDescriptionCa,
        sourceLocale: 'ca',
        targetLocale: 'en',
      })).text;
      const shortFr = (await translator.translateText({
        text: raw.shortDescriptionCa,
        sourceLocale: 'ca',
        targetLocale: 'fr',
      })).text;

      const descEs = esData?.descriptionEs || (await translator.translateText({
        text: raw.descriptionCa,
        sourceLocale: 'ca',
        targetLocale: 'es',
      })).text;
      const descEn = (await translator.translateText({
        text: raw.descriptionCa,
        sourceLocale: 'ca',
        targetLocale: 'en',
      })).text;
      const descFr = (await translator.translateText({
        text: raw.descriptionCa,
        sourceLocale: 'ca',
        targetLocale: 'fr',
      })).text;

      const images = await downloadAndOptimizeImages(
        id,
        raw.imageUrls,
        raw.nameCa,
        nameEs,
        nameEnRes.text,
        nameFrRes.text
      );

      const contentHash = computeContentHash({
        nameCa: raw.nameCa,
        shortDescriptionCa: raw.shortDescriptionCa,
        descriptionCa: raw.descriptionCa,
        priceAmount: raw.priceAmount,
        imageUrls: raw.imageUrls,
      });

      const specs = await Promise.all(
        raw.specsCa.map(async (s, sIdx) => ({
          key: s.key,
          label: {
            ca: s.label,
            es: esData?.specsEs[sIdx]?.label || s.label,
            en: (await translator.translateText({ text: s.label, sourceLocale: 'ca', targetLocale: 'en' })).text,
            fr: (await translator.translateText({ text: s.label, sourceLocale: 'ca', targetLocale: 'fr' })).text,
          },
          value: {
            ca: s.value,
            es: esData?.specsEs[sIdx]?.value || s.value,
            en: (await translator.translateText({ text: s.value, sourceLocale: 'ca', targetLocale: 'en' })).text,
            fr: (await translator.translateText({ text: s.value, sourceLocale: 'ca', targetLocale: 'fr' })).text,
          },
        }))
      );

      const baseProduct: Product = {
        id,
        source: {
          canonicalUrlCa: raw.urlCa,
          canonicalUrlEs: raw.urlEs,
          sourceSku: raw.sourceSku,
          cmsId: raw.cmsId,
        },
        slugs: {
          ca: `${id}-${slugify(raw.nameCa)}`,
          es: `${id}-${slugify(nameEs)}`,
          en: `${id}-${slugify(nameEnRes.text)}`,
          fr: `${id}-${slugify(nameFrRes.text)}`,
        },
        categoryId: `cat-${raw.categoryId}`,
        subcategoryIds: raw.subcategoryIds.map((s) => `cat-${s}`),
        brand: raw.brand,
        name: { ca: raw.nameCa, es: nameEs, en: nameEnRes.text, fr: nameFrRes.text },
        shortDescription: { ca: raw.shortDescriptionCa, es: shortEs, en: shortEn, fr: shortFr },
        description: { ca: raw.descriptionCa, es: descEs, en: descEn, fr: descFr },
        specs,
        price: {
          amount: raw.priceAmount,
          currency: 'EUR',
          vatIncluded: raw.priceAmount ? true : null,
          displayMode: raw.priceAmount ? 'price' : 'quote_only',
        },
        availability: 'unknown',
        medical: {
          isMedicalDevice: 'unknown',
          requiresPrescription: 'unknown',
          ceMarked: 'unknown',
        },
        images,
        featured: prev?.featured ?? idx < 6,
        isHidden: prev?.isHidden ?? false,
        seo: {
          title: {
            ca: `${raw.nameCa} | Ortopèdia Soler Girona`,
            es: `${nameEs} | Ortopedia Soler Girona`,
            en: `${nameEnRes.text} | Ortopèdia Soler Girona`,
            fr: `${nameFrRes.text} | Ortopèdia Soler Girona`,
          },
          description: {
            ca: raw.shortDescriptionCa || raw.nameCa,
            es: shortEs || nameEs,
            en: shortEn || nameEnRes.text,
            fr: shortFr || nameFrRes.text,
          },
        },
        syncMeta: {
          contentHash,
          firstSeenAt: prev?.syncMeta.firstSeenAt ?? now,
          lastSeenAt: now,
          lastChangedAt:
            prev && prev.syncMeta.contentHash === contentHash ? prev.syncMeta.lastChangedAt : now,
          status: 'active',
          missingRuns: 0,
        },
        translations: {
          es: esData
            ? {
                status: 'source',
                sourceLocale: 'es',
                sourceHash: hashSourceText(nameEs),
                glossaryVersion: glossary.version,
                provider: 'origin-es',
                updatedAt: now,
                reviewRequired: false,
              }
            : {
                status: 'machine',
                sourceLocale: 'ca',
                sourceHash: hashSourceText(raw.nameCa),
                glossaryVersion: glossary.version,
                provider: 'glossary-fallback',
                updatedAt: now,
                reviewRequired: false,
              },
          en: nameEnRes.meta,
          fr: nameFrRes.meta,
        },
      };

      const override = productOverrides[id];
      const merged = override ? { ...baseProduct, ...override } : baseProduct;
      processedProducts[idx] = ProductSchema.parse(merged);
      completed++;
      if (completed % 25 === 0 || completed === scraped.products.length) {
        console.log(`  Processed ${completed}/${scraped.products.length} products...`);
      }
    }

    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        while (cursor < scraped.products.length) {
          const current = cursor++;
          await processOneProduct(current);
        }
      })
    );

    for (const p of processedProducts) {
      if (p) nextProducts.push(p);
    }

    // Soft-delete missing products (pending_removal -> archived after 3 runs)
    for (const prev of existingCatalog) {
      if (seenIds.has(prev.id)) continue;
      const missingRuns = prev.syncMeta.missingRuns + 1;
      const status = missingRuns >= 3 ? 'archived' : 'pending_removal';
      nextProducts.push(
        ProductSchema.parse({
          ...prev,
          syncMeta: {
            ...prev.syncMeta,
            status,
            missingRuns,
          },
        })
      );
    }

    console.log(`3/5 Processing ${scraped.categories.length} categories & ${scraped.services.length} services...`);
    const CATEGORY_NAME_FIXES: Record<string, string> = {
      'scooter': 'Scooters',
      'extremidades inferiores': 'Extremitats inferiors',
    };
    const categories: Category[] = [];
    for (const c of scraped.categories) {
      const normalizedNameCa = CATEGORY_NAME_FIXES[c.name.trim().toLowerCase()] ?? c.name.trim();
      const nameEs = (await translator.translateText({ text: normalizedNameCa, sourceLocale: 'ca', targetLocale: 'es' })).text;
      const nameEn = (await translator.translateText({ text: normalizedNameCa, sourceLocale: 'ca', targetLocale: 'en' })).text;
      const nameFr = (await translator.translateText({ text: normalizedNameCa, sourceLocale: 'ca', targetLocale: 'fr' })).text;
      const descCa = c.description || normalizedNameCa;
      const descEs = (await translator.translateText({ text: descCa, sourceLocale: 'ca', targetLocale: 'es' })).text;
      const descEn = (await translator.translateText({ text: descCa, sourceLocale: 'ca', targetLocale: 'en' })).text;
      const descFr = (await translator.translateText({ text: descCa, sourceLocale: 'ca', targetLocale: 'fr' })).text;

      categories.push(
        CategorySchema.parse({
          id: `cat-${c.cmsId}`,
          cmsId: c.cmsId,
          parentId: c.parentCmsId ? `cat-${c.parentCmsId}` : null,
          slugs: {
            ca: `${c.cmsId}-${slugify(normalizedNameCa)}`,
            es: `${c.cmsId}-${slugify(nameEs)}`,
            en: `${c.cmsId}-${slugify(nameEn)}`,
            fr: `${c.cmsId}-${slugify(nameFr)}`,
          },
          name: { ca: normalizedNameCa, es: nameEs, en: nameEn, fr: nameFr },
          description: { ca: descCa, es: descEs, en: descEn, fr: descFr },
          sourceUrlCa: c.url,
          sourceUrlEs: c.esUrl,
          order: c.order,
        })
      );
    }

    const SERVICE_TITLE_FIXES: Record<string, string> = {
      'masectomia i presoteràpia': 'Mastectomia i pressoteràpia',
    };
    const services: ClinicalService[] = [];
    for (const s of scraped.services) {
      const normalizedTitleCa = SERVICE_TITLE_FIXES[s.titleCa.trim().toLowerCase()] ?? s.titleCa.trim();
      const cleanBodyCa = cleanCmsBodyText(s.bodyCa, s.titleCa);
      const cleanSummaryCa = cleanBodyCa.slice(0, 220).trim() + (cleanBodyCa.length > 220 ? '…' : '');
      const esSvc = await fetchSpanishService(fetcher, s, urlOverrides);
      const titleEs = esSvc?.titleEs || (await translator.translateText({ text: normalizedTitleCa, sourceLocale: 'ca', targetLocale: 'es' })).text;
      const titleEn = await translator.translateText({ text: normalizedTitleCa, sourceLocale: 'ca', targetLocale: 'en' });
      const titleFr = await translator.translateText({ text: normalizedTitleCa, sourceLocale: 'ca', targetLocale: 'fr' });

      const summaryEs = esSvc?.summaryEs || (await translator.translateText({ text: cleanSummaryCa, sourceLocale: 'ca', targetLocale: 'es' })).text;
      const summaryEn = (await translator.translateText({ text: cleanSummaryCa, sourceLocale: 'ca', targetLocale: 'en' })).text;
      const summaryFr = (await translator.translateText({ text: cleanSummaryCa, sourceLocale: 'ca', targetLocale: 'fr' })).text;

      const bodyEs = esSvc?.bodyEs || (await translator.translateText({ text: cleanBodyCa, sourceLocale: 'ca', targetLocale: 'es' })).text;
      const bodyEn = (await translator.translateText({ text: cleanBodyCa, sourceLocale: 'ca', targetLocale: 'en' })).text;
      const bodyFr = (await translator.translateText({ text: cleanBodyCa, sourceLocale: 'ca', targetLocale: 'fr' })).text;

      services.push(
        ClinicalServiceSchema.parse({
          id: `svc-${s.cmsId}`,
          cmsId: s.cmsId,
          slugs: {
            ca: `${s.cmsId}-${slugify(normalizedTitleCa)}`,
            es: `${s.cmsId}-${slugify(titleEs)}`,
            en: `${s.cmsId}-${slugify(titleEn.text)}`,
            fr: `${s.cmsId}-${slugify(titleFr.text)}`,
          },
          title: { ca: normalizedTitleCa, es: titleEs, en: titleEn.text, fr: titleFr.text },
          summary: { ca: cleanSummaryCa, es: summaryEs, en: summaryEn, fr: summaryFr },
          body: { ca: cleanBodyCa, es: bodyEs, en: bodyEn, fr: bodyFr },
          sourceUrlCa: s.urlCa,
          sourceUrlEs: s.urlEs,
          highlights: [],
          syncMeta: {
            contentHash: computeContentHash({ titleCa: s.titleCa, bodyCa: cleanBodyCa }),
            lastSeenAt: now,
            lastChangedAt: now,
          },
          translations: {
            es: {
              status: esSvc ? 'source' : 'machine',
              sourceLocale: esSvc ? 'es' : 'ca',
              sourceHash: hashSourceText(titleEs),
              glossaryVersion: glossary.version,
              provider: esSvc ? 'origin-es' : 'glossary-fallback',
              updatedAt: now,
              reviewRequired: false,
            },
            en: titleEn.meta,
            fr: titleFr.meta,
          },
        })
      );
    }

    await saveTranslationCache(cache);

    console.log('4/5 Writing staging snapshot & manifest...');
    await fs.rm(stagingDir, { recursive: true, force: true });
    await fs.mkdir(stagingDir, { recursive: true });

    const catalogJson = JSON.stringify(nextProducts, null, 2);
    const checksum = crypto.createHash('sha256').update(catalogJson).digest('hex');

    const manifest: SyncManifest = SyncManifestSchema.parse({
      schemaVersion: '1.0.0',
      runId,
      generatedAt: now,
      lastSuccessfulSyncAt: now,
      sourceBaseUrl: 'https://www.ortopediasoler.cat',
      glossaryVersion: glossary.version,
      counts: {
        totalActive: nextProducts.filter((p) => p.syncMeta.status === 'active').length,
        pendingRemoval: nextProducts.filter((p) => p.syncMeta.status === 'pending_removal').length,
        archived: nextProducts.filter((p) => p.syncMeta.status === 'archived').length,
        categories: categories.length,
        services: services.length,
      },
      checksum,
    });

    const syncReport = {
      runId,
      finishedAt: now,
      scrapeStats: scraped.stats,
      translationStats: {
        charsTranslated: translator.charsTranslatedThisRun,
        cacheHits: translator.cacheHits,
        cacheMisses: translator.cacheMisses,
      },
      counts: manifest.counts,
    };

    await fs.writeFile(path.join(stagingDir, 'catalog.json'), catalogJson, 'utf8');
    await fs.writeFile(path.join(stagingDir, 'categories.json'), JSON.stringify(categories, null, 2), 'utf8');
    await fs.writeFile(path.join(stagingDir, 'services.json'), JSON.stringify(services, null, 2), 'utf8');
    await fs.writeFile(path.join(stagingDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    await fs.writeFile(path.join(stagingDir, 'sync-report.json'), JSON.stringify(syncReport, null, 2), 'utf8');

    console.log('5/5 Backing up previous snapshot & promoting...');
    await createBackup(generatedDir, backupsDir, runId);
    for (const file of await fs.readdir(stagingDir)) {
      await fs.rename(path.join(stagingDir, file), path.join(generatedDir, file));
    }
    await fs.rm(stagingDir, { recursive: true, force: true });

    if (process.env.HEALTHCHECK_PING_URL) {
      await fetch(process.env.HEALTHCHECK_PING_URL).catch(() => {});
    }

    console.log('Sync completed successfully:', syncReport.counts);
  } finally {
    await fs.rm(lockFile, { force: true }).catch(() => {});
  }
}

const isDirectRun =
  process.argv[1]?.endsWith('run-sync.ts') || process.argv[1]?.endsWith('run-sync.js');

if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
