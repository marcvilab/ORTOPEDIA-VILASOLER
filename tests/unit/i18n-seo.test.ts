import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ClinicalService,
  GlossaryFileSchema,
  LOCALES,
  Product,
} from '../../src/lib/catalog/schema';
import {
  buildBreadcrumbJsonLd,
  buildMedicalBusinessJsonLd,
  buildProductJsonLd,
  buildServiceJsonLd,
  buildServicesJsonLd,
} from '../../src/lib/seo/jsonld';
import { isConfirmedField } from '../../src/config/site';
import {
  buildOpenGraphMetadata,
  buildRobotsMetadata,
  buildSitemapEntries,
  formatLocalizedUrl,
} from '../../src/lib/seo/metadata';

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
    expect(result['@id']).toBe(`${baseUrl}/#medical-business`);
    expect(result.additionalType).toBe('https://schema.org/LocalBusiness');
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
    expect(result.geo).toEqual({
      '@type': 'GeoCoordinates',
      latitude: 41.9765,
      longitude: 2.8168,
    });
    expect(result.knowsAbout).toContain('CatSalut PAO');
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

  afterEach(() => {
    delete process.env.GITHUB_PAGES;
    delete process.env.NEXT_PUBLIC_STATIC_EXPORT;
  });

  it('buildServiceJsonLd and buildServicesJsonLd build valid Schema.org Service and ItemList entries', () => {
    const sampleService: ClinicalService = {
      id: 'svc-6',
      cmsId: '6',
      slugs: { ca: '6-protesis', es: '6-protesis', en: '6-prostheses', fr: '6-protheses' },
      title: { ca: 'Pròtesis', es: 'Prótesis', en: 'Prostheses', fr: 'Prothèses' },
      summary: {
        ca: 'Pròtesis a mida amb tecnologia CAD-CAM.',
        es: 'Prótesis a medida con tecnología CAD-CAM.',
        en: 'Custom prostheses with CAD-CAM technology.',
        fr: 'Prothèses sur mesure avec technologie CAD-CAM.',
      },
      body: {
        ca: 'Cos complet en català.',
        es: 'Cuerpo completo en español.',
        en: 'Full English description.',
        fr: 'Description complète en français.',
      },
      sourceUrlCa: 'https://www.ortopediasoler.cat/ca/content/6-protesis',
      highlights: [],
      syncMeta: {
        contentHash: 'hash',
        lastSeenAt: '2026-01-01T00:00:00.000Z',
        lastChangedAt: '2026-01-01T00:00:00.000Z',
      },
      translations: {
        es: {
          status: 'source',
          sourceLocale: 'es',
          sourceHash: 'h',
          glossaryVersion: '2.0.0',
          updatedAt: '2026-01-01T00:00:00.000Z',
          reviewRequired: false,
        },
        en: {
          status: 'machine',
          sourceLocale: 'ca',
          sourceHash: 'h',
          glossaryVersion: '2.0.0',
          updatedAt: '2026-01-01T00:00:00.000Z',
          reviewRequired: false,
        },
        fr: {
          status: 'machine',
          sourceLocale: 'ca',
          sourceHash: 'h',
          glossaryVersion: '2.0.0',
          updatedAt: '2026-01-01T00:00:00.000Z',
          reviewRequired: false,
        },
      },
    };

    const single = buildServiceJsonLd(sampleService, 'en', baseUrl);
    expect(single['@context']).toBe('https://schema.org');
    expect(single['@type']).toBe('Service');
    expect(single.name).toBe('Prostheses');
    expect(single.serviceType).toBe('Prostheses');
    expect(single.url).toBe(`${baseUrl}/en/serveis#svc-6`);
    expect(single.provider).toMatchObject({
      '@type': 'MedicalBusiness',
      name: 'Ortopèdia Soler',
      telephone: '+34972208445',
    });
    expect(single.availableLanguage).toEqual(['ca', 'es', 'en', 'fr']);

    process.env.GITHUB_PAGES = 'true';
    const list = buildServicesJsonLd(
      [sampleService],
      'ca',
      'https://marcvilab.github.io/ORTOPEDIA-VILASOLER'
    );
    expect(list['@type']).toBe('ItemList');
    expect(list.url).toBe('https://marcvilab.github.io/ORTOPEDIA-VILASOLER/ca/serveis/');
    expect(list.numberOfItems).toBe(1);
    expect(list.itemListElement[0]?.item.url).toBe(
      'https://marcvilab.github.io/ORTOPEDIA-VILASOLER/ca/serveis/#svc-6'
    );
  });

  it('buildSitemapEntries enforces trailingSlash and x-default hreflang for GitHub Pages export', () => {
    const prod = makeSampleProduct();
    const pagesBase = 'https://marcvilab.github.io/ORTOPEDIA-VILASOLER';

    const pagesEntries = buildSitemapEntries({
      baseUrl: pagesBase,
      products: [prod],
      trailingSlash: true,
    });
    const homeCa = pagesEntries.find((e) => e.url === `${pagesBase}/ca/`);
    expect(homeCa).toBeDefined();
    expect(homeCa?.alternates?.languages?.ca).toBe(`${pagesBase}/ca/`);
    expect(homeCa?.alternates?.languages?.['x-default']).toBe(`${pagesBase}/ca/`);

    const prodEn = pagesEntries.find(
      (e) => e.url === `${pagesBase}/en/producte/os-101-wheelchair/`
    );
    expect(prodEn).toBeDefined();
    expect(prodEn?.alternates?.languages?.fr).toBe(
      `${pagesBase}/fr/producte/os-101-fauteuil-roulant/`
    );

    const standardEntries = buildSitemapEntries({
      baseUrl,
      products: [prod],
      trailingSlash: false,
    });
    expect(standardEntries[0]?.url).toBe(`${baseUrl}/ca`);
    expect(formatLocalizedUrl(baseUrl, 'es', '/cataleg', true)).toBe(
      `${baseUrl}/es/cataleg/`
    );
    expect(formatLocalizedUrl(baseUrl, 'es', '/cataleg', false)).toBe(
      `${baseUrl}/es/cataleg`
    );
  });
});

describe('i18n message placeholder parity', () => {
  it('keeps identical interpolation placeholders across ca, es, en, and fr', async () => {
    const messagesDir = path.join(process.cwd(), 'messages');
    const flatten = (obj: Record<string, unknown>, prefix = ''): Record<string, string> => {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k;
        if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
          Object.assign(out, flatten(v as Record<string, unknown>, key));
        } else {
          out[key] = String(v);
        }
      }
      return out;
    };

    const caMap = flatten(
      JSON.parse(await fs.readFile(path.join(messagesDir, 'ca.json'), 'utf8'))
    );
    for (const loc of LOCALES) {
      const locMap = flatten(
        JSON.parse(await fs.readFile(path.join(messagesDir, `${loc}.json`), 'utf8'))
      );
      for (const key of Object.keys(caMap)) {
        const phCa = (caMap[key]!.match(/\{[a-zA-Z0-9_]+\}/g) || []).sort();
        const phLoc = (locMap[key]!.match(/\{[a-zA-Z0-9_]+\}/g) || []).sort();
        expect(phLoc, `Placeholder mismatch at ${loc}.${key}`).toEqual(phCa);
      }
    }
  });
});

describe('Publication safety & AI/social metadata', () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_ENABLE_INDEXING;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_BASE_PATH;
    delete process.env.GITHUB_PAGES;
  });

  it('isConfirmedField filters out TBD placeholders and empty values', () => {
    expect(isConfirmedField('TBD (Raó social oficial)')).toBe(false);
    expect(isConfirmedField('  tbd ')).toBe(false);
    expect(isConfirmedField('')).toBe(false);
    expect(isConfirmedField(undefined)).toBe(false);
    expect(isConfirmedField('972 20 84 45')).toBe(true);
  });

  it('buildRobotsMetadata defaults to noindex/nofollow unless NEXT_PUBLIC_ENABLE_INDEXING=true', () => {
    delete process.env.NEXT_PUBLIC_ENABLE_INDEXING;
    expect(buildRobotsMetadata()).toEqual({ index: false, follow: false });

    process.env.NEXT_PUBLIC_ENABLE_INDEXING = 'false';
    expect(buildRobotsMetadata()).toEqual({ index: false, follow: false });

    process.env.NEXT_PUBLIC_ENABLE_INDEXING = 'true';
    expect(buildRobotsMetadata()).toEqual({ index: true, follow: true });
  });

  it('buildOpenGraphMetadata produces valid Open Graph and Twitter metadata respecting basePath', () => {
    process.env.GITHUB_PAGES = 'true';
    process.env.NEXT_PUBLIC_SITE_URL = 'https://marcvilab.github.io';
    process.env.NEXT_PUBLIC_BASE_PATH = '/ORTOPEDIA-VILASOLER';

    const meta = buildOpenGraphMetadata({
      locale: 'ca',
      title: 'Ortopèdia Soler · Girona',
      description: 'Ortopèdia tècnica a Girona',
    });

    expect(meta.openGraph).toMatchObject({
      type: 'website',
      siteName: 'Ortopèdia Soler',
      locale: 'ca_ES',
      url: 'https://marcvilab.github.io/ORTOPEDIA-VILASOLER/ca/',
    });
    expect(meta.twitter).toMatchObject({
      card: 'summary',
      title: 'Ortopèdia Soler · Girona',
      images: ['https://marcvilab.github.io/ORTOPEDIA-VILASOLER/logo-ortopedia-soler.png'],
    });
  });

  it('provides public/llms.txt without TBD placeholders', async () => {
    const llmsPath = path.join(process.cwd(), 'public', 'llms.txt');
    const content = await fs.readFile(llmsPath, 'utf8');
    expect(content).toContain('Ortopèdia Soler');
    expect(content).toContain('972 20 84 45');
    expect(content.toUpperCase()).not.toContain('TBD');
  });
});
