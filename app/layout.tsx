import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { siteName } from '../lib/brand';
import './style.css';

export const metadata: Metadata = {
  title: siteName,
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
};

export const viewport: Viewport = { themeColor: '#fff9ed', viewportFit: 'cover' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
