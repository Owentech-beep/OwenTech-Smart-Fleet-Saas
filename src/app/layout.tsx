import type { Metadata } from 'next';
import { Geist, IBM_Plex_Sans_Condensed } from 'next/font/google';
import './globals.css';

// Self-hosted at build time by next/font: browsers never contact Google. All SIL OFL 1.1.
// Blueprint §5.1: Geist (Owen's pick, O1, 21 Dec 2026) for text, headings and figures, and
// IBM Plex Sans Condensed 600 for identifiers. Each loader adds a metric-matched fallback (adjustFontFallback), so text set in the
// fallback before the file arrives takes the same space and nothing shifts when it swaps.
const geist = Geist({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-geist',
});
const plexSansCondensed = IBM_Plex_Sans_Condensed({
  weight: ['600'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plex-sc',
});

export const metadata: Metadata = {
  title: 'SmartFleet',
  description: 'Dispatch, driver app and fleet operations for South African hauliers.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA" className={`${geist.variable} ${plexSansCondensed.variable}`}>
      <body>{children}</body>
    </html>
  );
}
