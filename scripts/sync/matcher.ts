import * as cheerio from 'cheerio';
import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeSourceUrl, sanitizePlainText } from '../../src/lib/security/sanitize';
import { cleanCmsBodyText, PoliteFetcher, ScrapedProductRaw, ScrapedServiceRaw } from './scraper';

export interface SpanishProductData {
  nameEs: string;
  shortDescriptionEs: string;
  descriptionEs: string;
  specsEs: Array<{ key: string; label: string; value: string }>;
}

export interface SpanishServiceData {
  titleEs: string;
  summaryEs: string;
  bodyEs: string;
}

export async function loadUrlMatchOverrides(): Promise<Record<string, string>> {
  const filePath = path.join(process.cwd(), 'data', 'overrides', 'url-match.json');
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export function resolveEsUrl(
  urlCa: string,
  directEsUrl: string | undefined,
  overrides: Record<string, string>
): string | null {
  if (overrides[urlCa]) {
    return normalizeSourceUrl(overrides[urlCa]!);
  }
  if (directEsUrl) {
    return normalizeSourceUrl(directEsUrl);
  }
  return null;
}

export async function fetchSpanishProduct(
  fetcher: PoliteFetcher,
  product: ScrapedProductRaw,
  overrides: Record<string, string>
): Promise<SpanishProductData | null> {
  const esUrl = resolveEsUrl(product.urlCa, product.urlEs, overrides);
  if (!esUrl) return null;

  const html = await fetcher.fetchText(esUrl);
  if (!html) return null;

  const $ = cheerio.load(html);
  const nameEs = sanitizePlainText($('h1').first().text());
  if (!nameEs) return null;

  const shortDescriptionEs = sanitizePlainText($('#short_description_content').text());
  const descriptionEs =
    sanitizePlainText($('#idTab1, #more_info_sheets .rte, .product_description').first().text()) ||
    shortDescriptionEs;

  const specsEs: Array<{ key: string; label: string; value: string }> = [];
  $('#idTab2 tr, .table-data-sheet tr').each((idx, tr) => {
    const cells = $(tr).find('td, th');
    if (cells.length >= 2) {
      const label = sanitizePlainText($(cells[0]).text());
      const value = sanitizePlainText($(cells[1]).text());
      const key = product.specsCa[idx]?.key ?? `spec-${idx}`;
      if (label && value) {
        specsEs.push({ key, label, value });
      }
    }
  });

  return { nameEs, shortDescriptionEs, descriptionEs, specsEs };
}

export async function fetchSpanishService(
  fetcher: PoliteFetcher,
  service: ScrapedServiceRaw,
  overrides: Record<string, string>
): Promise<SpanishServiceData | null> {
  const esUrl = resolveEsUrl(service.urlCa, service.urlEs, overrides);
  if (!esUrl) return null;

  const html = await fetcher.fetchText(esUrl);
  if (!html) return null;

  const $ = cheerio.load(html);
  $('script, style, noscript, .breadcrumb').remove();
  const titleEs =
    sanitizePlainText($('#center_column h1, .rte h1, h1').first().text()) ||
    sanitizePlainText($('title').text().replace(/\s*-\s*Ortop[èe]dia Soler.*$/i, ''));
  const rawBody = sanitizePlainText($('#center_column .rte').first().text() || $('#center_column').first().text());
  const bodyEs = cleanCmsBodyText(rawBody, titleEs);
  if (!titleEs || !bodyEs) return null;

  const summaryEs = bodyEs.slice(0, 220).trim() + (bodyEs.length > 220 ? '…' : '');
  return { titleEs, summaryEs, bodyEs };
}
