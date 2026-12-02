import type { Metadata } from 'next';
import { Barlow, Oswald } from 'next/font/google';
import './globals.css';

const oswald = Oswald({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-oswald',
});

const barlow = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-barlow',
});

export const metadata: Metadata = {
  title: 'Community Esports Arena — Free Fire Tournament Portal',
  description: 'Official community tournament registration, payment verification, and match room portal.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${oswald.variable} ${barlow.variable}`}>
      <body className="font-sans antialiased bg-arena-950 text-slate-100 min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
