import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { CartDrawer } from '@/components/CartDrawer';
import { FavoritesDrawer } from '@/components/FavoritesDrawer';
import { MetaPixel } from '@/components/MetaPixel';
import { TrafficSourceTracker } from '@/components/TrafficSourceTracker';
import { ScrollRestorer } from '@/components/ScrollRestorer';
import { ScrollToTop } from '@/components/ScrollToTop';
import { WinterSnowfall } from '@/components/WinterAtmosphere';

import { SITE_URL, SITE_NAME } from '@/lib/config';
import { getCatalogMeta } from '@/lib/products';
import { organizationJsonLd, websiteJsonLd, jsonLdString } from '@/lib/seo';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'VEXARO — Інтернет-магазин брендового взуття та кросівок',
    template: '%s | VEXARO',
  },
  description:
    'Каталог оригінального та брендового взуття за вигідними цінами в Україні. Швидка доставка Новою Поштою 1–2 дні, накладений платіж без передоплати, примірка у відділенні.',
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: 'website',
    locale: 'uk_UA',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: 'VEXARO — Інтернет-магазин брендового взуття та кросівок',
    description:
      'Каталог брендового взуття та кросівок. Доставка Новою Поштою по Україні, оплата після примірки.',
  },
  // Dark square icon: the white emblem stays visible in Google results on light and dark themes
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48 64x64' },
      { url: '/icons/icon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icons/icon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icons/icon-144.png', sizes: '144x144', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const meta = await getCatalogMeta();
  const footerBrands = meta.brands
    .filter((b) => b.slug !== 'other' && b.count > 0)
    .slice(0, 14)
    .map((b) => ({ slug: b.slug, name: b.name }));

  return (
    <html lang="uk" className="dark">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5" />
        <link rel="preconnect" href="https://easydrop.one" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://easydrop.one" />
      </head>
      <body className="min-h-screen flex flex-col bg-background text-foreground antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString([organizationJsonLd(), websiteJsonLd()]) }}
        />
        <Suspense fallback={null}>
          <ScrollRestorer />
        </Suspense>

        <Suspense fallback={null}>
          <MetaPixel />
        </Suspense>

        <TrafficSourceTracker />

        <Suspense fallback={<div className="h-16 border-b border-border bg-background" />}>
          <Header />
        </Suspense>

        <main className="flex-1">
          {children}
        </main>

        <CartDrawer />
        <FavoritesDrawer />
        <Footer brands={footerBrands} />
        <Suspense fallback={null}>
          <ScrollToTop />
        </Suspense>
        <WinterSnowfall />
      </body>
    </html>
  );
}
