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

const ACRONYM_ALLOWLIST = new Set([
  'LED',
  'WC',
  'APP',
  'PVC',
  'ABS',
  'EVA',
  'LCA',
  'LCP',
  'IC',
  'ROM',
  'BOA',
  'MCP',
  'VIP',
  'E-VIP',
  'RGK',
  'XL',
  'IV',
  'II',
  'III',
  'TOM',
  'TIB-ROT',
  'TIP-ROT',
  'INSOLER',
  'ONG',
  'TV3',
  'CAD-CAM',
  'CA',
  'ES',
  'EN',
  'FR',
  'EU',
  'CE',
  'RGPD',
  'GDPR',
  'LSSI-CE',
  '3D',
  '2D',
]);

const SPECIAL_CASE_TOKENS: Record<string, string> = {
  INFINITYX: 'InfinityX',
  ADVCANCED: 'Advanced',
};

const TITLE_CASE_WORDS = new Set([
  'ERIS',
  'ENZO',
  'CERDEÑA',
  'IBIZA',
  'TENERIFE',
  'MENORKA',
  'MALLORKA',
  'PLUS',
  'SEDEO',
  'PRO',
  'LITE',
  'FLEXIBLE',
  'ADVANCED',
  'ALUX',
  'LINAK',
  'UP',
  'OVAL',
]);

export const CATEGORY_PARENT_MAP: Record<string, string> = {
  '13': '2',
  '14': '2',
  '15': '2',
  '16': '2',
  '18': '2',
  '19': '2',
  '20': '3',
  '21': '3',
  '22': '3',
  '23': '3',
  '24': '3',
  '25': '4',
  '26': '4',
  '27': '4',
  '28': '4',
  '29': '4',
  '37': '4',
  '30': '8',
  '31': '8',
  '32': '8',
  '41': '8',
};

const CATEGORY_NAME_FIXES: Record<string, string> = {
  mobilitat: 'Mobilitat',
  descans: 'Descans',
  bany: 'Bany',
  òrtesis: 'Òrtesis',
  ortesis: 'Òrtesis',
  complements: 'Complements',
  'material esportiu': 'Material esportiu',
  scooter: 'Scooters',
  'cadira rodes': 'Cadires de rodes',
  'cadira rodes elèctrica': 'Cadires de rodes elèctriques',
  'cadira rodes infantil': 'Cadires de rodes infantils',
  'extremidades inferiores': 'Extremitats inferiors',
  butaca: 'Butaques',
};

const ACCESSORIS_NAME_BY_CMS_ID: Record<string, string> = {
  '19': 'Accessoris de mobilitat',
  '24': 'Accessoris de descans',
  '29': 'Accessoris de bany',
};

const CATEGORY_DESCRIPTIONS_CA: Record<string, string> = {
  '2': 'Scooters elèctrics, cadires de rodes manuals i elèctriques, crosses, bastons i accessoris de mobilitat.',
  '3': 'Llits articulats elèctrics, matalassos antiescares, grues de transferència i butaques assistencials.',
  '4': 'Cadires i banquetes de dutxa, elevadors de banyera i vàter, barres de suport i cadires WC.',
  '8': "Òrtesis d'extremitat superior, extremitats inferiors, columna vertebral i ortopèdia pediàtrica.",
  '9': 'Ajudes tècniques per a la vida diària, alimentació adaptada, medicació i descans.',
  '38': 'Crioteràpia instantània i suports ortopèdics per a la recuperació esportiva.',
};

export function normalizeCategoryNameCa(rawName: string, cmsId: string): string {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  const key = trimmed.toLowerCase();
  if (key === 'accessoris' && ACCESSORIS_NAME_BY_CMS_ID[cmsId]) {
    return ACCESSORIS_NAME_BY_CMS_ID[cmsId]!;
  }
  return CATEGORY_NAME_FIXES[key] ?? trimmed;
}

export function normalizeCatalogText(
  input: string,
  options: { isTitle?: boolean; locale?: 'ca' | 'es' | 'en' | 'fr' } = {}
): string {
  if (!input) return '';
  const { isTitle = false, locale = 'ca' } = options;

  let text = input
    .replace(/\s+/g, ' ')
    .trim()
    // Fix common HTML-tag stripping spacing artifacts
    .replace(/\b(a|de)(\d+)\b/g, '$1 $2')
    .replace(/(\d+\s*(?:kg|cm|mm))([iy]|de)\b/gi, '$1 $2')
    .replace(/(\d+)\s*amp\b/gi, '$1 Ah')
    .replace(/mal\s*·\s*leable/gi, 'mal·leable')
    .replace(/\bfi ns\b/gi, 'fins')
    .replace(/\bdifi cultat\b/gi, 'dificultat')
    .replace(/\bdeincòmodes\b/gi, "d'incòmodes")
    .replace(/\bdeincómodas\b/gi, 'de incómodas')
    .replace(/\s+\.([a-zà-ÿ]{4,})/gi, ' $1')
    .replace(/\bADVCANCED\b/g, 'ADVANCED')
    .replace(/\blluces\b/gi, 'luces')
    .replace(/\bresplado\b/gi, 'respaldo')
    .replace(/\baagresivos\b/gi, 'agresivos')
    .replace(/\bform anatómica\b/gi, 'forma anatómica')
    .replace(/\bdisminució de la força o de la mobilitat\b/gi, 'disminució de la força o de la mobilitat');

  if (locale === 'ca') {
    text = text
      .replace(/\b(\d+)\s+y\s+(\d+\s*km\/h)\b/gi, '$1 i $2')
      .replace(/\bde incómodas pressions\b/gi, "d'incòmodes pressions")
      .replace(/^Silla con o sin respaldo\./i, 'Cadira amb respatller o sense.')
      .replace(/\bambn\b/gi, 'amb')
      .replace(/\bredniment\b/gi, 'rendiment')
      .replace(/\bssuport\b/gi, 'suport')
      .replace(/\bbatera\b/gi, 'bateria')
      .replace(/\bhosteoporosis\b/gi, 'osteoporosi');
  } else if (locale === 'es') {
    text = text
      .replace(/\(pacient i matalàs\)/gi, '(paciente y colchón)')
      .replace(/\bSegura i estable\b/g, 'Segura y estable')
      .replace(/\bSilla i taburete\b/g, 'Silla y taburete')
      .replace(/\bi irritaciones\b/g, 'e irritaciones')
      .replace(/\bi immovilización\b/gi, 'e inmovilización')
      .replace(/\bmecano-?i\b/g, 'y')
      .replace(/\b([a-záéíóúñ]+) i (los|sensación|metacarpofalángica)\b/gi, '$1 y $2');
  }

  // Normalize ALL-CAPS words (>=3 uppercase letters) not in acronym allowlist
  text = text.replace(
    /(?<![\p{L}\p{N}_-])([\p{Lu}]{3,}(?:-[\p{Lu}]{2,})*)(?![\p{L}\p{N}_-])/gu,
    (word, _g, offset: number) => {
      if (ACRONYM_ALLOWLIST.has(word)) return word;
      if (SPECIAL_CASE_TOKENS[word]) return SPECIAL_CASE_TOKENS[word]!;
      if (isTitle || TITLE_CASE_WORDS.has(word)) {
        return word.charAt(0) + word.slice(1).toLowerCase();
      }
      // At start of string or sentence, sentence-case; mid-sentence, lowercase
      const before = text.slice(0, offset).trimEnd();
      const isSentenceStart = offset === 0 || /[.!?]$/.test(before);
      if (isSentenceStart) {
        return word.charAt(0) + word.slice(1).toLowerCase();
      }
      return word.toLowerCase();
    }
  );

  // Also normalize standalone 2-letter "UP" in Sedeo Pro Advanced UP
  text = text.replace(/\bSedeo Pro Advanced UP\b/g, 'Sedeo Pro Advanced Up');

  return text.replace(/\s+/g, ' ').trim();
}

const CATALAN_LEAK_REGEX =
  /(?<![\p{L}\p{N}_])(?:amb|per a|dels|pels|lleugera?|lleugers|lleugeres|ultralleugera?|genoll|espatlla|colze|turmell|canell|coix[ií]|coixins|cadira|cadires|banyera|crossa|crosses|f[èe]rula|f[èe]rules|llit|llits|matal[àa]s|matalassos|grua|tractament|recolzament|respatller|respatllers|reposapeus|reposabra[çc]os|el[èe]ctric|el[èe]ctrica|el[èe]ctrics|el[èe]ctriques|mitjan[çc]ant|permet|disposa|estan|són|tancament|microganxet|bresca|colzera|genollera|turmellera|canellera|ombrera|musclera|neopr[èe]|anat[òo]mica?|r[òo]tula|obertura|millora|d[óo]na|suport|barres|disponible en diferents)(?![\p{L}\p{N}_])|(?:^|\s)[dls]['’][\p{L}]|\bsilla i taburete\b/iu;

export function hasCatalanLeaks(text: string): boolean {
  if (!text.trim()) return false;
  return CATALAN_LEAK_REGEX.test(text);
}

export function normalizeServiceBody(rawBody: string, locale: 'ca' | 'es' | 'en' | 'fr'): string {
  let text = rawBody
    .replace(/\s*Vegeu taula de mesures\s*/gi, ' ')
    .replace(/\s*Ver las tablas de medidas\s*/gi, ' ')
    .replace(/\s*View measurement tables\s*/gi, ' ')
    .replace(/\s*Voir les tableaux de mesures\s*/gi, ' ')
    .replace(/\.([A-ZÀÈÉÍÒÓÚÜÑÇ])/g, '. $1')
    .replace(/\s*-\s*Plataforma baropodomètrica\s*-\s*/gi, ' - Plataforma baropodomètrica - ')
    .replace(/PRÒTESIS EXTREMITAT INFERIOR/g, "PRÒTESIS D'EXTREMITAT INFERIOR")
    .replace(/PRÒTESIS EXTREMITAT SUPERIORS/g, "PRÒTESIS D'EXTREMITAT SUPERIOR")
    .replace(/ÒRTESIS EXTREMITAT INFERIOR/g, "ÒRTESIS D'EXTREMITAT INFERIOR")
    .replace(/\s+/g, ' ')
    .trim();

  if (locale === 'ca') {
    text = text
      .replace(/^Qui som\s+/i, '')
      .replace(/\b(a|de)(\d+)\b/g, '$1 $2')
      .replace(/\bmasectomia\b/gi, 'mastectomia')
      .replace(/\bsubstituteix\b/gi, 'substitueix')
      .replace(/\bindiviudals\b/gi, 'individuals')
      .replace(/\bconvensional\b/gi, 'convencional')
      .replace(/(?<![\p{L}\p{N}_])neuromusclesquelètic(?![\p{L}\p{N}_])/giu, 'neuromusculoesquelètic')
      .replace(/(?<![\p{L}\p{N}_])protetizació(?![\p{L}\p{N}_])/giu, 'protetització')
      .replace(/(?<![\p{L}\p{N}_])tuolè(?![\p{L}\p{N}_])/giu, 'toluè');
  } else if (locale === 'es') {
    text = text
      .replace(/^Quiénes somos\s+/i, '')
      .replace(/^Ortopèdia Esportiva\s+/i, '')
      .replace(/\bsensorizades\b/gi, 'sensorizadas')
      .replace(/(?<![\p{L}\p{N}_])tuolé(?![\p{L}\p{N}_])/giu, 'tolueno')
      .replace(/\bgamma\b/gi, 'gama');
  }

  return text;
}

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
    const existingServices = await readJsonSafe<ClinicalService[]>(
      path.join(generatedDir, 'services.json'),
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
    const existingServicesById = new Map(existingServices.map((s) => [s.id, s]));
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

      const cleanNameCa = normalizeCatalogText(raw.nameCa, { isTitle: true, locale: 'ca' });
      const cleanShortCa = normalizeCatalogText(raw.shortDescriptionCa, { locale: 'ca' });
      const cleanDescCa = normalizeCatalogText(raw.descriptionCa, { locale: 'ca' });

      const rawNameEs = esData?.nameEs
        ? normalizeCatalogText(esData.nameEs, { isTitle: true, locale: 'es' })
        : '';
      const useOriginNameEs = Boolean(rawNameEs) && !hasCatalanLeaks(rawNameEs);
      const nameEsRes = useOriginNameEs
        ? null
        : await translator.translateText({
            text: cleanNameCa,
            sourceLocale: 'ca',
            targetLocale: 'es',
            existingTranslation: prev?.name.es,
            existingMeta: prev?.translations.es,
          });
      const nameEs = normalizeCatalogText(
        useOriginNameEs ? rawNameEs : nameEsRes!.text,
        { isTitle: true, locale: 'es' }
      );

      const nameEnRes = await translator.translateText({
        text: cleanNameCa,
        sourceLocale: 'ca',
        targetLocale: 'en',
        existingTranslation: prev?.name.en,
        existingMeta: prev?.translations.en,
      });
      const nameFrRes = await translator.translateText({
        text: cleanNameCa,
        sourceLocale: 'ca',
        targetLocale: 'fr',
        existingTranslation: prev?.name.fr,
        existingMeta: prev?.translations.fr,
      });
      const nameEn = normalizeCatalogText(nameEnRes.text, { isTitle: true, locale: 'en' });
      const nameFr = normalizeCatalogText(nameFrRes.text, { isTitle: true, locale: 'fr' });

      const rawShortEs = esData?.shortDescriptionEs
        ? normalizeCatalogText(esData.shortDescriptionEs, { locale: 'es' })
        : '';
      const useOriginShortEs = Boolean(rawShortEs) && !hasCatalanLeaks(rawShortEs);
      const shortEs = normalizeCatalogText(
        useOriginShortEs
          ? rawShortEs
          : (
              await translator.translateText({
                text: cleanShortCa,
                sourceLocale: 'ca',
                targetLocale: 'es',
              })
            ).text,
        { locale: 'es' }
      );
      const shortEn = normalizeCatalogText(
        (
          await translator.translateText({
            text: cleanShortCa,
            sourceLocale: 'ca',
            targetLocale: 'en',
          })
        ).text,
        { locale: 'en' }
      );
      const shortFr = normalizeCatalogText(
        (
          await translator.translateText({
            text: cleanShortCa,
            sourceLocale: 'ca',
            targetLocale: 'fr',
          })
        ).text,
        { locale: 'fr' }
      );

      const rawDescEs = esData?.descriptionEs
        ? normalizeCatalogText(esData.descriptionEs, { locale: 'es' })
        : '';
      const useOriginDescEs = Boolean(rawDescEs) && !hasCatalanLeaks(rawDescEs);
      const descEs = normalizeCatalogText(
        useOriginDescEs
          ? rawDescEs
          : (
              await translator.translateText({
                text: cleanDescCa,
                sourceLocale: 'ca',
                targetLocale: 'es',
              })
            ).text,
        { locale: 'es' }
      );
      const descEn = normalizeCatalogText(
        (
          await translator.translateText({
            text: cleanDescCa,
            sourceLocale: 'ca',
            targetLocale: 'en',
          })
        ).text,
        { locale: 'en' }
      );
      const descFr = normalizeCatalogText(
        (
          await translator.translateText({
            text: cleanDescCa,
            sourceLocale: 'ca',
            targetLocale: 'fr',
          })
        ).text,
        { locale: 'fr' }
      );

      const images = await downloadAndOptimizeImages(
        id,
        raw.imageUrls,
        cleanNameCa,
        nameEs,
        nameEn,
        nameFr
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
            es:
              esData?.specsEs[sIdx]?.label ||
              (await translator.translateText({ text: s.label, sourceLocale: 'ca', targetLocale: 'es' })).text,
            en: (await translator.translateText({ text: s.label, sourceLocale: 'ca', targetLocale: 'en' })).text,
            fr: (await translator.translateText({ text: s.label, sourceLocale: 'ca', targetLocale: 'fr' })).text,
          },
          value: {
            ca: s.value,
            es:
              esData?.specsEs[sIdx]?.value ||
              (await translator.translateText({ text: s.value, sourceLocale: 'ca', targetLocale: 'es' })).text,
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
          ca: `${id}-${slugify(cleanNameCa)}`,
          es: `${id}-${slugify(nameEs)}`,
          en: `${id}-${slugify(nameEn)}`,
          fr: `${id}-${slugify(nameFr)}`,
        },
        categoryId: `cat-${raw.categoryId}`,
        subcategoryIds: raw.subcategoryIds.map((s) => `cat-${s}`),
        brand: raw.brand,
        name: { ca: cleanNameCa, es: nameEs, en: nameEn, fr: nameFr },
        shortDescription: { ca: cleanShortCa, es: shortEs, en: shortEn, fr: shortFr },
        description: { ca: cleanDescCa, es: descEs, en: descEn, fr: descFr },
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
            ca: `${cleanNameCa} | Ortopèdia Soler Girona`,
            es: `${nameEs} | Ortopedia Soler Girona`,
            en: `${nameEn} | Ortopèdia Soler Girona`,
            fr: `${nameFr} | Ortopèdia Soler Gérone`,
          },
          description: {
            ca: cleanShortCa || cleanDescCa || cleanNameCa,
            es: shortEs || descEs || nameEs,
            en: shortEn || descEn || nameEn,
            fr: shortFr || descFr || nameFr,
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
          es:
            useOriginNameEs && useOriginDescEs
              ? {
                  status: 'source',
                  sourceLocale: 'es',
                  sourceHash: hashSourceText(nameEs),
                  glossaryVersion: glossary.version,
                  provider: 'origin-es',
                  updatedAt: now,
                  reviewRequired: false,
                }
              : nameEsRes?.meta ?? {
                  status: 'machine',
                  sourceLocale: 'ca',
                  sourceHash: hashSourceText(cleanNameCa),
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
    const categories: Category[] = [];
    for (const c of scraped.categories) {
      const normalizedNameCa = normalizeCategoryNameCa(c.name, c.cmsId);
      const nameEs = normalizeCatalogText(
        (await translator.translateText({ text: normalizedNameCa, sourceLocale: 'ca', targetLocale: 'es' })).text,
        { isTitle: true, locale: 'es' }
      );
      const nameEn = normalizeCatalogText(
        (await translator.translateText({ text: normalizedNameCa, sourceLocale: 'ca', targetLocale: 'en' })).text,
        { isTitle: true, locale: 'en' }
      );
      const nameFr = normalizeCatalogText(
        (await translator.translateText({ text: normalizedNameCa, sourceLocale: 'ca', targetLocale: 'fr' })).text,
        { isTitle: true, locale: 'fr' }
      );
      const descCa =
        (c.description ? normalizeCatalogText(c.description, { locale: 'ca' }) : '') ||
        CATEGORY_DESCRIPTIONS_CA[c.cmsId] ||
        normalizedNameCa;
      const descEs = normalizeCatalogText(
        (await translator.translateText({ text: descCa, sourceLocale: 'ca', targetLocale: 'es' })).text,
        { locale: 'es' }
      );
      const descEn = normalizeCatalogText(
        (await translator.translateText({ text: descCa, sourceLocale: 'ca', targetLocale: 'en' })).text,
        { locale: 'en' }
      );
      const descFr = normalizeCatalogText(
        (await translator.translateText({ text: descCa, sourceLocale: 'ca', targetLocale: 'fr' })).text,
        { locale: 'fr' }
      );

      const resolvedParentCmsId = c.parentCmsId ?? CATEGORY_PARENT_MAP[c.cmsId] ?? null;

      categories.push(
        CategorySchema.parse({
          id: `cat-${c.cmsId}`,
          cmsId: c.cmsId,
          parentId: resolvedParentCmsId ? `cat-${resolvedParentCmsId}` : null,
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
    const SERVICE_TITLE_FIXES_ES: Record<string, string> = {
      'masectomía y presoterapia': 'Mastectomía y presoterapia',
    };
    const SERVICE_HIGHLIGHTS: Record<string, Array<{ ca: string; es: string; en: string; fr: string }>> = {
      '6': [
        { ca: 'Tecnologia CAD-CAM', es: 'Tecnología CAD-CAM', en: 'CAD-CAM technology', fr: 'Technologie CAD-CAM' },
        { ca: 'Alineament Laser Posture', es: 'Alineación Laser Posture', en: 'Laser Posture alignment', fr: 'Alignement Laser Posture' },
        { ca: 'Certificació Otto Bock C-Leg i Genium', es: 'Certificación Otto Bock C-Leg y Genium', en: 'Otto Bock C-Leg & Genium certified', fr: 'Certifié Otto Bock C-Leg et Genium' },
      ],
      '7': [
        { ca: 'Adaptació a mida', es: 'Adaptación a medida', en: 'Custom fitting', fr: 'Adaptation sur mesure' },
        { ca: 'Extremitat superior, inferior i columna', es: 'Extremidad superior, inferior y columna', en: 'Upper limb, lower limb & spine', fr: 'Membre supérieur, inférieur et rachis' },
        { ca: 'Ortopèdia infantil', es: 'Ortopedia infantil', en: 'Pediatric orthopedics', fr: 'Orthopédie pédiatrique' },
      ],
      '10': [
        { ca: 'INSOLER · Escàner 2D i 3D', es: 'INSOLER · Escáner 2D y 3D', en: 'INSOLER · 2D & 3D scanning', fr: 'INSOLER · Scanner 2D et 3D' },
        { ca: 'Plataforma baropodomètrica', es: 'Plataforma baropodométrica', en: 'Baropodometric platform', fr: 'Plateforme baropodométrique' },
        { ca: 'Especialistes en peu diabètic', es: 'Especialistas en pie diabético', en: 'Diabetic foot specialists', fr: 'Spécialistes du pied diabétique' },
      ],
      '8': [
        { ca: 'Drenatge limfàtic', es: 'Drenaje linfático', en: 'Lymphatic drainage', fr: 'Drainage lymphatique' },
        { ca: 'Peces compressives a mida', es: 'Prendas compresivas a medida', en: 'Custom compression garments', fr: 'Vêtements compressifs sur mesure' },
        { ca: 'Atenció íntima personalitzada', es: 'Atención íntima personalizada', en: 'Personalized private fitting', fr: 'Accompagnement personnalisé' },
      ],
      '9': [
        { ca: 'Prevenció de lesions', es: 'Prevención de lesiones', en: 'Injury prevention', fr: 'Prévention des blessures' },
        { ca: 'Plantilles i ortesis esportives', es: 'Plantillas y órtesis deportivas', en: 'Sports insoles & braces', fr: 'Semelles et orthèses sportives' },
      ],
    };

    const services: ClinicalService[] = [];
    for (const s of scraped.services) {
      const prevSvc = existingServicesById.get(`svc-${s.cmsId}`);
      const normalizedTitleCa = SERVICE_TITLE_FIXES[s.titleCa.trim().toLowerCase()] ?? s.titleCa.trim();
      const rawBodyCa = cleanCmsBodyText(s.bodyCa, s.titleCa);
      const cleanBodyCa = normalizeServiceBody(rawBodyCa, 'ca');
      const cleanSummaryCa =
        cleanBodyCa.replace(/\s+/g, ' ').slice(0, 220).trim() +
        (cleanBodyCa.length > 220 ? '…' : '');

      const esSvc = await fetchSpanishService(fetcher, s, urlOverrides);
      const rawTitleEs =
        esSvc?.titleEs ||
        (prevSvc?.translations.es.provider === 'origin-es' ? prevSvc.title.es : '') ||
        (await translator.translateText({ text: normalizedTitleCa, sourceLocale: 'ca', targetLocale: 'es' })).text;
      const titleEs = SERVICE_TITLE_FIXES_ES[rawTitleEs.trim().toLowerCase()] ?? rawTitleEs.trim();

      const titleEn = await translator.translateText({ text: normalizedTitleCa, sourceLocale: 'ca', targetLocale: 'en' });
      const titleFr = await translator.translateText({ text: normalizedTitleCa, sourceLocale: 'ca', targetLocale: 'fr' });

      const rawBodyEs =
        esSvc?.bodyEs ||
        (prevSvc?.translations.es.provider === 'origin-es' ? prevSvc.body.es : '') ||
        (await translator.translateText({ text: cleanBodyCa, sourceLocale: 'ca', targetLocale: 'es' })).text;
      const bodyEs = normalizeServiceBody(rawBodyEs, 'es');
      const summaryEs =
        bodyEs.replace(/\s+/g, ' ').slice(0, 220).trim() +
        (bodyEs.length > 220 ? '…' : '');

      const bodyEn = normalizeServiceBody(
        (await translator.translateText({ text: cleanBodyCa, sourceLocale: 'ca', targetLocale: 'en' })).text,
        'en'
      );
      const summaryEn =
        bodyEn.replace(/\s+/g, ' ').slice(0, 220).trim() +
        (bodyEn.length > 220 ? '…' : '');

      const bodyFr = normalizeServiceBody(
        (await translator.translateText({ text: cleanBodyCa, sourceLocale: 'ca', targetLocale: 'fr' })).text,
        'fr'
      );
      const summaryFr =
        bodyFr.replace(/\s+/g, ' ').slice(0, 220).trim() +
        (bodyFr.length > 220 ? '…' : '');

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
          highlights: SERVICE_HIGHLIGHTS[s.cmsId] ?? [],
          syncMeta: {
            contentHash: computeContentHash({ titleCa: normalizedTitleCa, bodyCa: cleanBodyCa }),
            lastSeenAt: now,
            lastChangedAt: now,
          },
          translations: {
            es: {
              status: esSvc || prevSvc?.translations.es.provider === 'origin-es' ? 'source' : 'machine',
              sourceLocale: esSvc || prevSvc?.translations.es.provider === 'origin-es' ? 'es' : 'ca',
              sourceHash: hashSourceText(titleEs),
              glossaryVersion: glossary.version,
              provider: esSvc || prevSvc?.translations.es.provider === 'origin-es' ? 'origin-es' : 'glossary-fallback',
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
