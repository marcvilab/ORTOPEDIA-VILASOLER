export const siteConfig = {
  brandName: 'Ortopèdia Soler',
  legalName: 'TBD (Raó social oficial)',
  taxId: 'TBD (NIF/CIF)',
  healthRegistryNumber: 'TBD (Núm. autorització sanitària Departament de Salut - E.4 Ortopedias)',
  technicalDirector: 'TBD (Nom i núm. col·legiació director/a tècnic/a ortopèdic/a)',
  foundedYear: 1970, // >50 anys d'experiència familiar (3a generació)
  address: {
    street: 'Bernat Boades, 15 - 17',
    postalCode: '17005',
    city: 'Girona',
    region: 'Catalunya',
    country: 'ES',
    geo: {
      lat: 41.9765,
      lng: 2.8168,
      verified: false, // TBD confirmar coordenades exactes
    },
  },
  contact: {
    phoneDisplay: '972 20 84 45',
    phoneHref: 'tel:+34972208445',
    email: 'comercial@ortopediasoler.cat',
    whatsappHref: 'TBD', // Confirmar número WhatsApp oficial
    openingHours: 'TBD (Horari d’atenció al públic)',
  },
  certifications: [
    'Otto Bock Certified (C-Leg, Genium, sistemes mioelèctrics)',
    'Tecnologia CAD-CAM i Laser Posture',
    'Establiment sanitari E.4 Ortopedias (RD 1277/2003 / Decret 203/2026)',
  ],
  social: {
    sourceSiteUrl: 'https://www.ortopediasoler.cat/ca/',
  },
} as const;

export function isConfirmedField(value: string | undefined): value is string {
  return Boolean(value && !value.trim().toUpperCase().startsWith('TBD'));
}
