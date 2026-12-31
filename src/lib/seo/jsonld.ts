import { siteConfig } from '@/config/site';
import { ClinicalService, LOCALES, Locale, Product } from '@/lib/catalog/schema';
import { formatLocalizedUrl, isTrailingSlashEnabled } from './metadata';

function withOptionalTrailingSlash(url: string, trailingSlash = isTrailingSlashEnabled()): string {
  if (!trailingSlash) return url;
  if (/[?#]/.test(url)) return url;
  return url.endsWith('/') ? url : `${url}/`;
}

export function buildMedicalBusinessJsonLd(baseUrl: string) {
  const cleanBase = baseUrl.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalBusiness',
    '@id': `${cleanBase}/#medical-business`,
    additionalType: 'https://schema.org/LocalBusiness',
    name: siteConfig.brandName,
    url: cleanBase,
    telephone: '+34972208445',
    email: siteConfig.contact.email,
    foundingDate: String(siteConfig.foundedYear),
    isAcceptingNewPatients: true,
    address: {
      '@type': 'PostalAddress',
      streetAddress: siteConfig.address.street,
      postalCode: siteConfig.address.postalCode,
      addressLocality: siteConfig.address.city,
      addressRegion: siteConfig.address.region,
      addressCountry: siteConfig.address.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: siteConfig.address.geo.lat,
      longitude: siteConfig.address.geo.lng,
    },
    hasMap: 'https://www.google.com/maps/search/?api=1&query=Bernat+Boades+15-17+17005+Girona',
    areaServed: {
      '@type': 'AdministrativeArea',
      name: 'Girona i Catalunya',
    },
    availableLanguage: [...LOCALES],
    medicalSpecialty: 'Orthopedic',
    knowsAbout: [
      'Prosthetics',
      'Orthotics',
      'CAD-CAM',
      'INSOLER 3D Orthopedic Insoles',
      'Diabetic Foot Care',
      'CatSalut PAO',
    ],
    sameAs: [siteConfig.social.sourceSiteUrl],
  };
}

export function buildProductJsonLd(
  product: Product,
  locale: Locale,
  baseUrl: string
) {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name[locale],
    description: product.shortDescription[locale] || product.description[locale],
    url: formatLocalizedUrl(cleanBase, locale, `/producte/${product.slugs[locale]}`),
    image: product.images.map((img) =>
      img.url.startsWith('http') ? img.url : `${cleanBase}${img.url}`
    ),
  };

  if (product.source.sourceSku) {
    jsonLd.sku = product.source.sourceSku;
  }
  if (product.brand) {
    jsonLd.brand = {
      '@type': 'Brand',
      name: product.brand,
    };
  }
  // Only include offers when a real price exists (never publish price: "0")
  if (product.price.displayMode === 'price' && product.price.amount !== null) {
    jsonLd.offers = {
      '@type': 'Offer',
      priceCurrency: product.price.currency,
      price: product.price.amount.toFixed(2),
      availability:
        product.availability === 'in_stock'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/PreOrder',
    };
  }

  return jsonLd;
}

export function buildServiceJsonLd(
  service: ClinicalService,
  locale: Locale,
  baseUrl: string
) {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const pageUrl = formatLocalizedUrl(cleanBase, locale, '/serveis');
  const serviceUrl = `${pageUrl}#${service.id}`;

  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': serviceUrl,
    name: service.title[locale],
    serviceType: service.title[locale],
    description: service.summary[locale] || service.body[locale],
    url: serviceUrl,
    category: 'Orthopedic Care',
    provider: {
      '@type': 'MedicalBusiness',
      name: siteConfig.brandName,
      url: cleanBase,
      telephone: '+34972208445',
      email: siteConfig.contact.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: siteConfig.address.street,
        postalCode: siteConfig.address.postalCode,
        addressLocality: siteConfig.address.city,
        addressRegion: siteConfig.address.region,
        addressCountry: siteConfig.address.country,
      },
    },
    areaServed: {
      '@type': 'AdministrativeArea',
      name: 'Girona i Catalunya',
    },
    availableLanguage: [...LOCALES],
  };
}

export function buildServicesJsonLd(
  services: ClinicalService[],
  locale: Locale,
  baseUrl: string
) {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const pageUrl = formatLocalizedUrl(cleanBase, locale, '/serveis');

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    url: pageUrl,
    numberOfItems: services.length,
    itemListElement: services.map((service, idx) => {
      const { '@context': _ctx, ...serviceEntity } = buildServiceJsonLd(
        service,
        locale,
        cleanBase
      );
      return {
        '@type': 'ListItem',
        position: idx + 1,
        item: serviceEntity,
      };
    }),
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: withOptionalTrailingSlash(item.url),
    })),
  };
}

export function buildFaqJsonLd(
  faqs: Array<{ question: string; answer: string }>
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildBlogJsonLd(
  baseUrl: string,
  locale: Locale,
  title: string,
  description: string
) {
  const cleanBase = baseUrl.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: title,
    description,
    url: formatLocalizedUrl(cleanBase, locale, '/novetats'),
    inLanguage: locale,
    publisher: {
      '@type': 'MedicalBusiness',
      name: siteConfig.brandName,
      url: cleanBase,
    },
  };
}

export function buildArticleJsonLd(params: {
  baseUrl: string;
  locale: Locale;
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt?: string;
  author: string;
}) {
  const cleanBase = params.baseUrl.replace(/\/$/, '');
  const url = formatLocalizedUrl(cleanBase, params.locale, `/novetats/${params.slug}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: params.title,
    description: params.description,
    url,
    mainEntityOfPage: url,
    datePublished: params.publishedAt,
    dateModified: params.updatedAt || params.publishedAt,
    inLanguage: params.locale,
    author: {
      '@type': 'Organization',
      name: params.author,
    },
    publisher: {
      '@type': 'MedicalBusiness',
      name: siteConfig.brandName,
      url: cleanBase,
    },
  };
}


