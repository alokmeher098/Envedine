import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './globals.css';
import { site } from '@/lib/site';
import { SPLASH } from './splash';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: 'Envedine: QR menu, orders, billing and stock for restaurants', template: '%s · Envedine' },
  description: 'Guests scan the QR on the table and order from their phone. The kitchen gets it instantly. GST bills with UPI, stock, expenses, staff and reports. Plans from ₹999/month.',
  openGraph: { title: 'Envedine', description: site.tagline, type: 'website' },
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#111111' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: SPLASH }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}<Script src="/static/js/loader.js" strategy="afterInteractive" /></body>
    </html>
  );
}
