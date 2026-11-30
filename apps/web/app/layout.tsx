import type { Metadata, Viewport } from 'next';
import { Funnel_Display, Funnel_Sans, Martian_Mono } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const display = Funnel_Display({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-display' });
const sans = Funnel_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-sans' });
const mono = Martian_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: { default: 'CounterPay', template: '%s · CounterPay' },
  description: 'Show a QR code, take USDC, and let CounterPay check every payment before you hand anything over.',
};
export const viewport: Viewport = { themeColor: '#F6F7FA' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
