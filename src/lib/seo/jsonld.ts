import { siteConfig } from '@/config/site';
import { Locale, Product } from '@/lib/catalog/schema';

export function buildMedicalBusinessJsonLd(baseUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalBusiness',
    name: siteConfig.brandName,
    url: baseUrl,
    telephone: '+34972208445',
    email: siteConfig.contact.email,
    foundingDate: String(siteConfig.foundedYear),
    address: {
      '@type': 'PostalAddress',
      streetAddress: siteConfig.address.street,
      postalCode: siteConfig.address.postalCode,
      addressLocality: siteConfig.address.city,
      addressRegion: siteConfig.address.region,
      addressCountry: siteConfig.address.country,
    },
    areaServed: {
      '@type': 'AdministrativeArea',
      name: 'Girona i Catalunya',
    },
    medicalSpecialty: 'Orthopedic',
  };
}

export function buildProductJsonLd(
  product: Product,
  locale: Locale,
  baseUrl: string
) {
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name[locale],
    description: product.shortDescription[locale] || product.description[locale],
    url: `${baseUrl}/${locale}/producte/${product.slugs[locale]}`,
    image: product.images.map((img) =>
      img.url.startsWith('http') ? img.url : `${baseUrl}${img.url}`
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
      item: item.url,
    })),
  };
}
