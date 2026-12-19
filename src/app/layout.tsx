import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import './globals.css';

// Self-hosted at build time by next/font: browsers never contact Google.
const manrope = Manrope({ subsets: ['latin'], display: 'swap', variable: '--font-manrope' });

export const metadata: Metadata = {
  title: 'SmartFleet',
  description: 'Dispatch, driver app and fleet operations for South African hauliers.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA" className={manrope.variable}>
      <body>{children}</body>
    </html>
  );
}
