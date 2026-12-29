import { describe, expect, it } from 'vitest';
import { normalizeSourceUrl, sanitizePlainText, slugify } from '../../src/lib/security/sanitize';
import {
  evaluateCircuitBreaker,
  hasCatalanLeaks,
  normalizeCatalogText,
  normalizeCategoryNameCa,
} from '../../scripts/sync/run-sync';
import { cleanCmsBodyText, extractCmsIdFromUrl } from '../../scripts/sync/scraper';
import {
  applyGlossaryFallback,
  buildCacheKey,
  hashSourceText,
  TranslationPipeline,
} from '../../scripts/sync/translate';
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

  it('matches accented and ALL-CAPS glossary terms while protecting doNotTranslate brands', () => {
    const glossaryWithAccents: GlossaryFile = {
      version: '2.0.0',
      doNotTranslate: ['Otto Bock', 'C-Leg'],
      terms: [
        { ca: 'òrtesis', es: 'órtesis', en: 'orthoses', fr: 'orthèses' },
        { ca: 'complements', es: 'complementos', en: 'daily living aids', fr: 'compléments et aides' },
        { ca: 'material esportiu', es: 'material deportivo', en: 'sports medicine & recovery', fr: 'matériel sportif' },
        { ca: 'cama', es: 'pierna', en: 'leg', fr: 'jambe' },
      ],
    };

    expect(applyGlossaryFallback('ÒRTESIS', 'ca', 'en', glossaryWithAccents)).toBe('Orthoses');
    expect(applyGlossaryFallback('ÒRTESIS', 'ca', 'fr', glossaryWithAccents)).toBe('Orthèses');
    expect(applyGlossaryFallback('COMPLEMENTS', 'ca', 'en', glossaryWithAccents)).toBe('Daily living aids');
    expect(applyGlossaryFallback('MATERIAL ESPORTIU', 'ca', 'es', glossaryWithAccents)).toBe('Material deportivo');
    expect(applyGlossaryFallback('Otto Bock C-Leg', 'ca', 'en', glossaryWithAccents)).toBe('Otto Bock C-Leg');
  });
});

describe('Catalog & Service Normalization', () => {
  it('cleans PrestaShop CMS breadcrumbs, CSS, and jQuery without wiping body text', () => {
    const rawBody =
      "Inici>Pròtesis Pròtesis Quan per una malaltia es perd una part del cos. div#big_image{ width:256px; } div#thumbs ul li{ float:left; } $(document).ready(function(){ $(\"a.thumb\").click(function(){ return false; }); }) PRÒTESIS EXTREMITAT INFERIOR Oferim pròtesis certificades.";
    const cleaned = cleanCmsBodyText(rawBody, 'Pròtesis');
    expect(cleaned).toContain('Quan per una malaltia es perd una part del cos.');
    expect(cleaned).toContain('PRÒTESIS EXTREMITAT INFERIOR Oferim pròtesis certificades.');
    expect(cleaned).not.toContain('div#big_image');
    expect(cleaned).not.toContain('$(document).ready');
  });

  it('normalizes ALL-CAPS product text, categories, and detects Catalan leaks in ES', () => {
    expect(normalizeCategoryNameCa('ÒRTESIS', '8')).toBe('Òrtesis');
    expect(normalizeCategoryNameCa('Accessoris', '19')).toBe('Accessoris de mobilitat');
    expect(normalizeCategoryNameCa('Accessoris', '29')).toBe('Accessoris de bany');
    expect(normalizeCategoryNameCa('Extremidades inferiores', '31')).toBe('Extremitats inferiors');

    expect(normalizeCatalogText('Scooter MALLORKA PLUS', { isTitle: true, locale: 'ca' })).toBe(
      'Scooter Mallorka Plus'
    );
    expect(normalizeCatalogText('Llums LED i PVC amb SEDEO PRO', { locale: 'ca' })).toBe(
      'Llums LED i PVC amb Sedeo Pro'
    );
    expect(normalizeCatalogText('fins a170 kgi 12 kgde pes', { locale: 'ca' })).toBe(
      'fins a 170 kg i 12 kg de pes'
    );

    expect(hasCatalanLeaks('Silla de ruedas eléctrica amb tracció posterior.')).toBe(true);
    expect(hasCatalanLeaks('Los reposabrazos son abatibles y extraíbles.')).toBe(false);
  });
});
