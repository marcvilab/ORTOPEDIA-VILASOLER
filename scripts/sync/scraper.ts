import * as cheerio from 'cheerio';
import { normalizeSourceUrl, sanitizePlainText, slugify } from '../../src/lib/security/sanitize';

export interface ScrapedCategory {
  cmsId: string;
  name: string;
  description: string;
  url: string;
  esUrl?: string;
  parentCmsId: string | null;
  order: number;
}

export interface ScrapedProductRaw {
  cmsId: string;
  sourceSku?: string;
  urlCa: string;
  urlEs?: string;
  categoryId: string;
  subcategoryIds: string[];
  brand?: string;
  nameCa: string;
  shortDescriptionCa: string;
  descriptionCa: string;
  priceAmount: number | null;
  imageUrls: string[];
  specsCa: Array<{ key: string; label: string; value: string }>;
}

export interface ScrapedServiceRaw {
  cmsId: string;
  urlCa: string;
  urlEs?: string;
  titleCa: string;
  summaryCa: string;
  bodyCa: string;
}

export interface ScrapeResult {
  categories: ScrapedCategory[];
  products: ScrapedProductRaw[];
  services: ScrapedServiceRaw[];
  stats: {
    requests: number;
    errors: number;
    errorRatio: number;
  };
}

export interface ScraperOptions {
  baseUrl?: string;
  minDelayMs?: number;
  maxConcurrency?: number;
  timeoutMs?: number;
  maxRetries?: number;
}

const DEFAULT_OPTS: Required<ScraperOptions> = {
  baseUrl: 'https://www.ortopediasoler.cat',
  minDelayMs: Number(process.env.SYNC_MIN_DELAY_MS ?? 400),
  maxConcurrency: Number(process.env.SYNC_MAX_CONCURRENCY ?? 2),
  timeoutMs: 15000,
  maxRetries: 3,
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class PoliteFetcher {
  private lastRequestAt = 0;
  public requests = 0;
  public errors = 0;

  constructor(private opts: Required<ScraperOptions>) {}

  async fetchText(rawUrl: string): Promise<string | null> {
    const url = normalizeSourceUrl(rawUrl);
    if (!url) {
      this.errors++;
      return null;
    }

    for (let attempt = 0; attempt <= this.opts.maxRetries; attempt++) {
      const now = Date.now();
      const wait = Math.max(0, this.opts.minDelayMs - (now - this.lastRequestAt));
      if (wait > 0) await sleep(wait);
      this.lastRequestAt = Date.now();
      this.requests++;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs);

      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'OrtopediaSolerCatalogSync/1.0 (+https://www.ortopediasoler.cat)',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          },
          redirect: 'follow',
        });
        clearTimeout(timer);

        if (res.status === 429 || res.status >= 500) {
          if (attempt < this.opts.maxRetries) {
            const backoff = Math.pow(2, attempt) * 1000 + Math.random() * 400;
            await sleep(backoff);
            continue;
          }
          this.errors++;
          return null;
        }
        if (!res.ok) {
          this.errors++;
          return null;
        }
        return await res.text();
      } catch {
        clearTimeout(timer);
        if (attempt < this.opts.maxRetries) {
          const backoff = Math.pow(2, attempt) * 800 + Math.random() * 300;
          await sleep(backoff);
          continue;
        }
        this.errors++;
        return null;
      }
    }
    return null;
  }
}

export function extractCmsIdFromUrl(url: string): string | null {
  const m = url.match(/\/(?:content\/)?(\d+)-[^/]+(?:\.html)?$/);
  return m?.[1] ?? null;
}

export function parseHomeCategories(html: string): ScrapedCategory[] {
  const $ = cheerio.load(html);
  const seen = new Map<string, ScrapedCategory>();
  let order = 0;

  const BLOCK_PARENT_MAP: Record<string, string> = {
    'lofadva-block-2': '2',
    'lofadva-block-3': '3',
    'lofadva-block-4': '4',
    'lofadva-block-5': '8',
  };

  $('a[href]').each((_, el) => {
    const rawHref = $(el).attr('href');
    if (!rawHref) return;
    const url = normalizeSourceUrl(rawHref);
    if (!url || !url.includes('/ca/')) return;
    if (url.includes('/content/') || url.endsWith('.html') || url.endsWith('/1-home')) return;

    const match = url.match(/\/ca\/(\d+)-([^/?#]+)$/);
    if (!match) return;
    const cmsId = match[1]!;

    let parentCmsId: string | null = null;
    for (const [cls, parentId] of Object.entries(BLOCK_PARENT_MAP)) {
      if ($(el).closest(`.${cls}`).length > 0 && parentId !== cmsId) {
        parentCmsId = parentId;
        break;
      }
    }

    if (seen.has(cmsId)) {
      const existing = seen.get(cmsId)!;
      if (!existing.parentCmsId && parentCmsId) {
        existing.parentCmsId = parentCmsId;
      }
      return;
    }

    const name = sanitizePlainText($(el).text()) || match[2]!.replace(/-/g, ' ');
    seen.set(cmsId, {
      cmsId,
      name,
      description: '',
      url,
      parentCmsId,
      order: order++,
    });
  });

  return [...seen.values()];
}

export function parseCategoryProductUrls(html: string): {
  productUrls: string[];
  nextPageUrl: string | null;
  description: string;
  esUrl?: string;
} {
  const $ = cheerio.load(html);
  const productUrls = new Set<string>();

  $('#product_list a.product_img_link, #product_list h3 a, .product_list a.product_img_link, .product_list h5 a').each(
    (_, el) => {
      const href = $(el).attr('href');
      if (!href) return;
      const url = normalizeSourceUrl(href);
      if (url && url.includes('/ca/') && url.endsWith('.html')) {
        productUrls.add(url);
      }
    }
  );

  const nextEl = $('#pagination_next:not(.disabled) a, li.pagination_next:not(.disabled) a').first();
  const nextHref = nextEl.attr('href');
  const nextPageUrl =
    nextHref && nextHref !== '#' && !nextHref.startsWith('javascript:')
      ? normalizeSourceUrl(nextHref)
      : null;
  const description = sanitizePlainText($('.cat_desc, .rte').first().text());
  const esHref = $('#languages_block_top a[href*="/es/"]').attr('href');
  const esUrl = esHref ? normalizeSourceUrl(esHref) ?? undefined : undefined;

  return {
    productUrls: [...productUrls],
    nextPageUrl,
    description,
    esUrl,
  };
}

export function parseProductPage(
  html: string,
  urlCa: string,
  categoryId: string
): ScrapedProductRaw | null {
  const $ = cheerio.load(html);
  $('script, style, noscript').remove();
  const cmsId = extractCmsIdFromUrl(urlCa);
  if (!cmsId) return null;

  const nameCa = sanitizePlainText($('h1').first().text());
  if (!nameCa) return null;

  const shortDescriptionCa = sanitizePlainText($('#short_description_content').text());
  const descriptionCa = sanitizePlainText($('#idTab1, #more_info_sheets .rte, .product_description').first().text()) || shortDescriptionCa;
  const sourceSku = sanitizePlainText($('#product_reference span').text()) || undefined;
  const brand = sanitizePlainText($('.product_manufacturer a, #product_manufacturer span').first().text()) || undefined;

  const priceRaw = sanitizePlainText($('#our_price_display').first().text());
  let priceAmount: number | null = null;
  if (priceRaw) {
    const num = Number(priceRaw.replace(/[^\d.,]/g, '').replace(',', '.'));
    if (Number.isFinite(num) && num > 0) priceAmount = num;
  }

  const imageSet = new Set<string>();
  $('#image-block img, #thumbs_list a, #thumbs_list img').each((_, el) => {
    const raw = $(el).attr('href') || $(el).attr('src');
    if (!raw) return;
    // Prefer -large or -thickbox over -medium/-small
    const upgraded = raw.replace(/-(small|medium|home)\//, '-large/');
    const norm = normalizeSourceUrl(upgraded);
    if (norm && /\.(jpe?g|png|webp)$/i.test(norm)) {
      imageSet.add(norm);
    }
  });

  const specsCa: Array<{ key: string; label: string; value: string }> = [];
  $('#idTab2 tr, .table-data-sheet tr').each((_, tr) => {
    const cells = $(tr).find('td, th');
    if (cells.length >= 2) {
      const label = sanitizePlainText($(cells[0]).text());
      const value = sanitizePlainText($(cells[1]).text());
      if (label && value) {
        specsCa.push({ key: slugify(label), label, value });
      }
    }
  });

  const esHref = $('#languages_block_top a[href*="/es/"]').attr('href');
  const urlEs = esHref ? normalizeSourceUrl(esHref) ?? undefined : undefined;

  return {
    cmsId,
    sourceSku,
    urlCa,
    urlEs,
    categoryId,
    subcategoryIds: [],
    brand,
    nameCa,
    shortDescriptionCa,
    descriptionCa,
    priceAmount,
    imageUrls: [...imageSet],
    specsCa,
  };
}

function stripReadyScripts(input: string): string {
  let out = input;
  const markerRegex = /(?:\$|jQuery)\s*\(\s*document\s*\)\s*\.ready\s*\(/gi;
  let match: RegExpExecArray | null;
  while ((match = markerRegex.exec(out)) !== null) {
    const start = match.index;
    let idx = start + match[0].length;
    let depth = 1;
    while (idx < out.length && depth > 0) {
      const ch = out[idx];
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      idx++;
    }
    while (idx < out.length && (out[idx] === ';' || out[idx] === ' ' || out[idx] === '\t')) {
      idx++;
    }
    out = out.slice(0, start) + ' ' + out.slice(idx);
    markerRegex.lastIndex = 0;
  }
  return out;
}

export function cleanCmsBodyText(rawText: string, title: string): string {
  let clean = stripReadyScripts(rawText)
    // Remove inline CSS rules (must anchor on tag#id / tag.class / #id / .class so prose is untouched)
    .replace(
      /(?:^|\s|\})((?:[a-z][a-z0-9]*[#.][a-z0-9_-]+|[#.][a-z0-9_-]+)(?:\s+[a-z0-9#._,:>-]+){0,4}\s*\{[^}]*\})/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  if (title) {
    const escapedTitle = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    clean = clean
      .replace(
        new RegExp(`^(?:Inici|Inicio|Home|Accueil)\\s*>\\s*${escapedTitle}(?=\\s|$)`, 'i'),
        ' '
      )
      .trim();
  }

  clean = clean
    .replace(/^(?:Inici|Inicio|Home|Accueil)\s*>\s*\S+(?=\s|$)/i, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (title && clean.toLowerCase().startsWith(title.toLowerCase())) {
    clean = clean.slice(title.length).replace(/^[\s:>-]+/, '').trim();
  }
  return clean;
}

export function parseServicePage(html: string, urlCa: string): ScrapedServiceRaw | null {
  const $ = cheerio.load(html);
  $('script, style, noscript, .breadcrumb').remove();
  const cmsId = extractCmsIdFromUrl(urlCa);
  if (!cmsId) return null;

  const titleCa =
    sanitizePlainText($('#center_column h1, .rte h1, h1').first().text()) ||
    sanitizePlainText($('title').text().replace(/\s*-\s*Ortop[èe]dia Soler.*$/i, ''));
  const rawBody = sanitizePlainText($('#center_column .rte').first().text() || $('#center_column').first().text());
  const bodyCa = cleanCmsBodyText(rawBody, titleCa);
  if (!titleCa || !bodyCa) return null;

  const summaryCa = bodyCa.slice(0, 220).trim() + (bodyCa.length > 220 ? '…' : '');
  const esHref = $('#languages_block_top a[href*="/es/"]').attr('href');
  const urlEs = esHref ? normalizeSourceUrl(esHref) ?? undefined : undefined;

  return {
    cmsId,
    urlCa,
    urlEs,
    titleCa,
    summaryCa,
    bodyCa,
  };
}

export async function scrapeOrtopediaSoler(
  customOpts: ScraperOptions = {}
): Promise<ScrapeResult> {
  const opts = { ...DEFAULT_OPTS, ...customOpts };
  const fetcher = new PoliteFetcher(opts);

  const homeHtml = await fetcher.fetchText(`${opts.baseUrl}/ca/`);
  if (!homeHtml) {
    throw new Error('Failed to fetch home page /ca/');
  }

  const categories = parseHomeCategories(homeHtml);
  const productMap = new Map<string, ScrapedProductRaw>();

  // Discover all product URLs across categories (following pagination)
  const visitedCatPages = new Set<string>();
  for (const cat of categories) {
    let pageUrl: string | null = cat.url;
    let guard = 0;
    while (pageUrl && guard < 15 && !visitedCatPages.has(pageUrl)) {
      visitedCatPages.add(pageUrl);
      guard++;
      const catHtml = await fetcher.fetchText(pageUrl);
      if (!catHtml) break;

      const parsed = parseCategoryProductUrls(catHtml);
      if (guard === 1) {
        cat.description = parsed.description;
        cat.esUrl = parsed.esUrl;
      }

      for (const prodUrl of parsed.productUrls) {
        const prodId = extractCmsIdFromUrl(prodUrl);
        if (!prodId) continue;

        if (productMap.has(prodId)) {
          const existing = productMap.get(prodId)!;
          if (!existing.subcategoryIds.includes(cat.cmsId) && existing.categoryId !== cat.cmsId) {
            existing.subcategoryIds.push(cat.cmsId);
          }
          continue;
        }

        const prodHtml = await fetcher.fetchText(prodUrl);
        if (!prodHtml) continue;
        const prod = parseProductPage(prodHtml, prodUrl, cat.cmsId);
        if (prod) {
          productMap.set(prod.cmsId, prod);
        }
      }

      pageUrl = parsed.nextPageUrl;
    }
    console.log(`  [cat ${cat.cmsId}] ${cat.name} -> total products so far: ${productMap.size}`);
  }

  // Discover & scrape clinical services / content pages
  const $home = cheerio.load(homeHtml);
  const contentUrls = new Set<string>();
  $home('a[href*="/ca/content/"]').each((_, el) => {
    const href = $home(el).attr('href');
    const url = href ? normalizeSourceUrl(href) : null;
    if (url) contentUrls.add(url);
  });

  const services: ScrapedServiceRaw[] = [];
  for (const sUrl of contentUrls) {
    const html = await fetcher.fetchText(sUrl);
    if (!html) continue;
    const svc = parseServicePage(html, sUrl);
    if (svc) services.push(svc);
  }

  return {
    categories,
    products: [...productMap.values()],
    services,
    stats: {
      requests: fetcher.requests,
      errors: fetcher.errors,
      errorRatio: fetcher.requests > 0 ? fetcher.errors / fetcher.requests : 0,
    },
  };
}
