import { describe, expect, it } from 'vitest';
import { normalizeSourceUrl, sanitizePlainText, slugify } from '../../src/lib/security/sanitize';
import { evaluateCircuitBreaker } from '../../scripts/sync/run-sync';
import { extractCmsIdFromUrl } from '../../scripts/sync/scraper';
import { buildCacheKey, hashSourceText, TranslationPipeline } from '../../scripts/sync/translate';
import { GlossaryFile } from '../../src/lib/catalog/schema';

const mockGlossary: GlossaryFile = {
  version: '1.0.0',
  doNotTranslate: ['Otto Bock', 'C-Leg'],
  terms: [
    {
      ca: 'cadira de rodes',
      es: 'silla de ruedas',
      en: 'wheelchair',
      fr: 'fauteuil roulant',
    },
  ],
};

describe('Security & Sanitize', () => {
  it('upgrades allowed http URLs to https and blocks external SSRF hosts', () => {
    expect(normalizeSourceUrl('http://ortopediasoler.cat/ca/2-mobilitat')).toBe(
      'https://www.ortopediasoler.cat/ca/2-mobilitat'
    );
    expect(normalizeSourceUrl('https://evil.com/steal')).toBeNull();
    expect(normalizeSourceUrl('file:///etc/passwd')).toBeNull();
  });

  it('strips scripts and HTML tags cleanly', () => {
    expect(sanitizePlainText('<script>alert(1)</script><p>Cadira &amp; Bany</p>')).toBe(
      'Cadira & Bany'
    );
  });

  it('slugifies Catalan accents properly', () => {
    expect(slugify('Pròtesi Elèctrica d’Última Generació')).toBe(
      'protesi-electrica-d-ultima-generacio'
    );
  });
});

describe('Scraper helpers & Circuit Breaker', () => {
  it('extracts PrestaShop CMS IDs from product and content URLs', () => {
    expect(extractCmsIdFromUrl('https://www.ortopediasoler.cat/ca/scooter/312-scooter-eris.html')).toBe('312');
    expect(extractCmsIdFromUrl('https://www.ortopediasoler.cat/ca/content/6-protesis')).toBe('6');
  });

  it('trips circuit breaker when error ratio or catalog drop is too high', () => {
    expect(
      evaluateCircuitBreaker({ previousActiveCount: 50, newScrapedCount: 48, errorRatio: 0.25 }).tripped
    ).toBe(true);
    expect(
      evaluateCircuitBreaker({ previousActiveCount: 50, newScrapedCount: 30, errorRatio: 0 }).tripped
    ).toBe(true);
    expect(
      evaluateCircuitBreaker({ previousActiveCount: 50, newScrapedCount: 49, errorRatio: 0.02 }).tripped
    ).toBe(false);
  });
});

describe('Translation Pipeline', () => {
  it('uses persistent cache on repeated texts and respects locked translations', async () => {
    const cache = {};
    const pipeline = new TranslationPipeline(mockGlossary, cache);

    const first = await pipeline.translateText({
      text: 'Cadira de rodes',
      sourceLocale: 'ca',
      targetLocale: 'en',
    });
    expect(first.text).toBe('Wheelchair');
    expect(pipeline.cacheMisses).toBe(1);

    const second = await pipeline.translateText({
      text: 'Cadira de rodes',
      sourceLocale: 'ca',
      targetLocale: 'en',
    });
    expect(second.text).toBe('Wheelchair');
    expect(pipeline.cacheHits).toBe(1);

    const lockedRes = await pipeline.translateText({
      text: 'Cadira de rodes modificada',
      sourceLocale: 'ca',
      targetLocale: 'en',
      existingTranslation: 'Custom Human Wheelchair',
      existingMeta: {
        status: 'locked',
        sourceLocale: 'ca',
        sourceHash: hashSourceText('Cadira de rodes'),
        glossaryVersion: '1.0.0',
        updatedAt: new Date().toISOString(),
        reviewRequired: false,
      },
    });
    expect(lockedRes.text).toBe('Custom Human Wheelchair');
    expect(lockedRes.meta.reviewRequired).toBe(true);
  });

  it('produces deterministic cache keys', () => {
    const k1 = buildCacheKey('ca', 'en', '1.0.0', 'Hola');
    const k2 = buildCacheKey('ca', 'en', '1.0.0', '  Hola ');
    expect(k1).toBe(k2);
  });
});
