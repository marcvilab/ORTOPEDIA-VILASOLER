import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';
import { CookieBanner } from '@/components/CookieBanner';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { MobileActionBar } from '@/components/MobileActionBar';
import { routing } from '@/i18n/routing';
import { Locale } from '@/lib/catalog/schema';
import { buildMedicalBusinessJsonLd } from '@/lib/seo/jsonld';
import {
  buildAlternates,
  buildOpenGraphMetadata,
  buildRobotsMetadata,
  resolveSiteBaseUrl,
} from '@/lib/seo/metadata';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc = (routing.locales.includes(locale as Locale) ? locale : 'ca') as Locale;
  const t = await getTranslations({ locale: loc, namespace: 'meta' });
  const title = t('siteTitle');
  const description = t('siteDescription');
  const social = buildOpenGraphMetadata({ locale: loc, title, description });

  return {
    title,
    description,
    robots: buildRobotsMetadata(),
    alternates: buildAlternates(loc, { ca: '', es: '', en: '', fr: '' }),
    ...social,
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as Locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const baseUrl = resolveSiteBaseUrl();
  const jsonLd = buildMedicalBusinessJsonLd(baseUrl);

  return (
    <html lang={locale} suppressHydrationWarning className={jakarta.className}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="flex min-h-screen flex-col antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <NextIntlClientProvider messages={messages}>
            <Header />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <div className="pb-20 md:pb-0">
              <Footer />
            </div>
            <MobileActionBar />
            <CookieBanner />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
