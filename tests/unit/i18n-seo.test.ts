import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GlossaryFileSchema, LOCALES, Product } from '../../src/lib/catalog/schema';
import {
  buildBreadcrumbJsonLd,
  buildMedicalBusinessJsonLd,
  buildProductJsonLd,
} from '../../src/lib/seo/jsonld';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

function makeSampleProduct(overrides: Partial<Product> = {}): Product {
  const now = '2026-01-01T00:00:00.000Z';
  const translationMeta = {
    status: 'machine' as const,
    sourceLocale: 'ca' as const,
    sourceHash: 'abc123',
    glossaryVersion: '1.0.0',
    updatedAt: now,
    reviewRequired: false,
  };

  return {
    id: 'os-101',
    source: {
      canonicalUrlCa: 'https://www.ortopediasoler.cat/ca/mobilitat/101-cadira-rodes.html',
      canonicalUrlEs: 'https://www.ortopediasoler.cat/es/movilidad/101-silla-ruedas.html',
      sourceSku: 'OS-101',
      cmsId: '101',
    },
    slugs: {
      ca: 'os-101-cadira-de-rodes',
      es: 'os-101-silla-de-ruedas',
      en: 'os-101-wheelchair',
      fr: 'os-101-fauteuil-roulant',
    },
    categoryId: 'cat-2',
    subcategoryIds: [],
    brand: 'Otto Bock',
    name: {
      ca: 'Cadira de rodes lleugera',
      es: 'Silla de ruedas ligera',
      en: 'Lightweight wheelchair',
      fr: 'Fauteuil roulant léger',
    },
    shortDescription: {
      ca: 'Cadira plegable d’alumini.',
      es: 'Silla plegable de aluminio.',
      en: 'Foldable aluminum wheelchair.',
      fr: 'Fauteuil pliant en aluminium.',
    },
    description: {
      ca: 'Descripció completa de la cadira.',
      es: 'Descripción completa de la silla.',
      en: 'Full wheelchair description.',
      fr: 'Description complète du fauteuil.',
    },
    specs: [],
    price: {
      amount: null,
      currency: 'EUR',
      vatIncluded: null,
      displayMode: 'quote_only',
    },
    availability: 'on_order',
    medical: {
      isMedicalDevice: true,
      requiresPrescription: false,
      ceMarked: true,
    },
    images: [
      {
        id: 'img-1',
        sourceUrl: 'https://www.ortopediasoler.cat/img/p/101.jpg',
        storageKey: 'products/os-101/main.webp',
        url: '/media/products/os-101/main.webp',
        sha256: 'deadbeef',
        mimeType: 'image/webp',
        width: 800,
        height: 800,
        alt: {
          ca: 'Cadira de rodes lleugera',
          es: 'Silla de ruedas ligera',
          en: 'Lightweight wheelchair',
          fr: 'Fauteuil roulant léger',
        },
        isPrimary: true,
      },
    ],
    featured: false,
    isHidden: false,
    seo: {
      title: {
        ca: 'Cadira de rodes lleugera | Ortopèdia Soler',
        es: 'Silla de ruedas ligera | Ortopèdia Soler',
        en: 'Lightweight wheelchair | Ortopèdia Soler',
        fr: 'Fauteuil roulant léger | Ortopèdia Soler',
      },
      description: {
        ca: 'Cadira plegable d’alumini.',
        es: 'Silla plegable de aluminio.',
        en: 'Foldable aluminum wheelchair.',
        fr: 'Fauteuil pliant en aluminium.',
      },
    },
    syncMeta: {
      contentHash: 'hash123',
      firstSeenAt: now,
      lastSeenAt: now,
      lastChangedAt: now,
      status: 'active',
      missingRuns: 0,
    },
    translations: {
      es: translationMeta,
      en: translationMeta,
      fr: translationMeta,
    },
    ...overrides,
  };
}

describe('i18n message parity', () => {
  it('has 100% exact JSON key parity across ca, es, en, and fr', async () => {
    const messagesDir = path.join(process.cwd(), 'messages');
    const keysByLocale: Record<string, string[]> = {};

    for (const locale of LOCALES) {
      const raw = await fs.readFile(path.join(messagesDir, `${locale}.json`), 'utf8');
      const json = JSON.parse(raw) as Record<string, unknown>;
      keysByLocale[locale] = collectLeafKeys(json);
    }

    const baseKeys = keysByLocale.ca!;
    expect(baseKeys.length).toBeGreaterThan(0);

    for (const locale of LOCALES) {
      expect(keysByLocale[locale]).toEqual(baseKeys);
    }
  });
});

describe('i18n glossary validation', () => {
  it('validates data/i18n/glossary.json against GlossaryFileSchema', async () => {
    const glossaryPath = path.join(process.cwd(), 'data', 'i18n', 'glossary.json');
    const raw = JSON.parse(await fs.readFile(glossaryPath, 'utf8'));
    const parsed = GlossaryFileSchema.parse(raw);

    expect(parsed.version).toBeTruthy();
    expect(parsed.doNotTranslate.length).toBeGreaterThan(0);
    expect(parsed.terms.length).toBeGreaterThan(0);
    for (const term of parsed.terms) {
      for (const locale of LOCALES) {
        expect(term[locale].trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe('SEO JSON-LD builders', () => {
  const baseUrl = 'https://www.ortopediasoler.cat';

  it('buildMedicalBusinessJsonLd builds valid MedicalBusiness schema', () => {
    const result = buildMedicalBusinessJsonLd(baseUrl);

    expect(result['@context']).toBe('https://schema.org');
    expect(result['@type']).toBe('MedicalBusiness');
    expect(result.name).toBe('Ortopèdia Soler');
    expect(result.url).toBe(baseUrl);
    expect(result.telephone).toBe('+34972208445');
    expect(result.email).toBe('comercial@ortopediasoler.cat');
    expect(result.foundingDate).toBe('1970');
    expect(result.medicalSpecialty).toBe('Orthopedic');
    expect(result.address).toEqual({
      '@type': 'PostalAddress',
      streetAddress: 'Bernat Boades, 15 - 17',
      postalCode: '17005',
      addressLocality: 'Girona',
      addressRegion: 'Catalunya',
      addressCountry: 'ES',
    });
    expect(result.areaServed).toEqual({
      '@type': 'AdministrativeArea',
      name: 'Girona i Catalunya',
    });
  });

  it('buildProductJsonLd omits offers and never emits price: "0" when displayMode === "quote_only"', () => {
    const quoteProduct = makeSampleProduct({
      price: {
        amount: null,
        currency: 'EUR',
        vatIncluded: null,
        displayMode: 'quote_only',
      },
    });
    const result = buildProductJsonLd(quoteProduct, 'ca', baseUrl);

    expect(result['@context']).toBe('https://schema.org');
    expect(result['@type']).toBe('Product');
    expect(result.name).toBe('Cadira de rodes lleugera');
    expect(result.url).toBe(`${baseUrl}/ca/producte/os-101-cadira-de-rodes`);
    expect(result.image).toEqual([`${baseUrl}/media/products/os-101/main.webp`]);
    expect(result.sku).toBe('OS-101');
    expect(result.brand).toEqual({ '@type': 'Brand', name: 'Otto Bock' });
    expect(result).not.toHaveProperty('offers');
    expect(JSON.stringify(result)).not.toContain('"price":"0"');

    // Even if amount were 0 on a quote_only product, offers must still be omitted
    const quoteZeroAmount = makeSampleProduct({
      price: {
        amount: 0,
        currency: 'EUR',
        vatIncluded: null,
        displayMode: 'quote_only',
      },
    });
    const resultZero = buildProductJsonLd(quoteZeroAmount, 'es', baseUrl);
    expect(resultZero).not.toHaveProperty('offers');
  });

  it('buildProductJsonLd emits offers when displayMode === "price"', () => {
    const pricedInStock = makeSampleProduct({
      availability: 'in_stock',
      price: {
        amount: 349.5,
        currency: 'EUR',
        vatIncluded: true,
        displayMode: 'price',
      },
    });
    const result = buildProductJsonLd(pricedInStock, 'en', baseUrl);

    expect(result.url).toBe(`${baseUrl}/en/producte/os-101-wheelchair`);
    expect(result.offers).toEqual({
      '@type': 'Offer',
      priceCurrency: 'EUR',
      price: '349.50',
      availability: 'https://schema.org/InStock',
    });

    const pricedOnOrder = makeSampleProduct({
      availability: 'on_order',
      price: {
        amount: 1200,
        currency: 'EUR',
        vatIncluded: true,
        displayMode: 'price',
      },
    });
    const resultPreOrder = buildProductJsonLd(pricedOnOrder, 'fr', baseUrl);
    expect(resultPreOrder.offers).toEqual({
      '@type': 'Offer',
      priceCurrency: 'EUR',
      price: '1200.00',
      availability: 'https://schema.org/PreOrder',
    });
  });

  it('buildBreadcrumbJsonLd builds ordered BreadcrumbList items starting at position 1', () => {
    const items = [
      { name: 'Inici', url: `${baseUrl}/ca` },
      { name: 'Catàleg', url: `${baseUrl}/ca/cataleg` },
      { name: 'Cadira de rodes lleugera', url: `${baseUrl}/ca/producte/os-101-cadira-de-rodes` },
    ];
    const result = buildBreadcrumbJsonLd(items);

    expect(result).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Inici',
          item: `${baseUrl}/ca`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Catàleg',
          item: `${baseUrl}/ca/cataleg`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'Cadira de rodes lleugera',
          item: `${baseUrl}/ca/producte/os-101-cadira-de-rodes`,
        },
      ],
    });
  });
});
