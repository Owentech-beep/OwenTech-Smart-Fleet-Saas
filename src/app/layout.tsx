import type { Metadata } from 'next';
import { Barlow, Barlow_Semi_Condensed, IBM_Plex_Sans_Condensed } from 'next/font/google';
import './globals.css';

// Self-hosted at build time by next/font: browsers never contact Google. All SIL OFL 1.1.
// Barlow sets sentences; Barlow Semi Condensed sets columns and codes; IBM Plex Sans Condensed
// sets identifiers, because Barlow draws I and l identically (blueprint §5 check, 20 Dec 2026).
const barlow = Barlow({
  weight: ['400', '500', '600'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-barlow',
});
const barlowSemiCondensed = Barlow_Semi_Condensed({
  weight: ['400', '600'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-barlow-sc',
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
    <html
      lang="en-ZA"
      className={`${barlow.variable} ${barlowSemiCondensed.variable} ${plexSansCondensed.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
