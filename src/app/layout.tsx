import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import localFont from 'next/font/local';
import { Noto_Sans_Bengali } from 'next/font/google';
import './globals.css';
import 'locomotive-scroll/dist/locomotive-scroll.css';
import { ScrollEnhancements } from '@/components/ScrollEnhancements';

const moonscape = localFont({
  src: '../../public/fonts/Moonscape-Demo/Moonscape Demo.otf',
  weight: '400',
  style: 'normal',
  variable: '--font-booyah',
  display: 'swap',
});

const cascadiaCode = localFont({
  src: '../../public/fonts/Cascadia Code/CascadiaCodeNF-Bold.ttf',
  weight: '700',
  style: 'normal',
  variable: '--font-cascadia-code',
  display: 'swap',
});

const spaceGrotesk = localFont({
  src: '../../public/fonts/Space_Grotesk/SpaceGrotesk-SemiBold.ttf',
  weight: '600',
  style: 'normal',
  variable: '--font-space-grotesk',
  display: 'swap',
});

const spaceMono = localFont({
  src: [
    {
      path: '../../public/fonts/Space_Mono/SpaceMono-Regular.ttf',
      weight: '400',
      style: 'normal',
    },
    {
      path: '../../public/fonts/Space_Mono/SpaceMono-Italic.ttf',
      weight: '400',
      style: 'italic',
    },
    {
      path: '../../public/fonts/Space_Mono/SpaceMono-Bold.ttf',
      weight: '700',
      style: 'normal',
    },
    {
      path: '../../public/fonts/Space_Mono/SpaceMono-BoldItalic.ttf',
      weight: '700',
      style: 'italic',
    },
  ],
  variable: '--font-space-mono',
  display: 'swap',
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sans-bengali',
  display: 'swap',
  preload: false,
});

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
  return {
    title: locale === 'bn'
      ? 'বালিয়াডাঙ্গী বুয়াহ কাপ R1 — ফ্রি ফায়ার টুর্নামেন্ট'
      : 'Baliadangi BOOYAH Cup R1 — Free Fire Tournament',
    description: locale === 'bn'
      ? 'অফিশিয়াল কমিউনিটি টুর্নামেন্ট নিবন্ধন, পেমেন্ট যাচাই ও ম্যাচ রুম পোর্টাল।'
      : 'Official community tournament registration, payment verification, and match room portal.',
    icons: {
      icon: '/images/logos/bbc-icon.png',
      shortcut: '/images/logos/bbc-icon.png',
      apple: '/images/logos/bbc-icon.png',
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const localeCookie = (await cookies()).get('bbc-language')?.value;
  const locale = localeCookie === 'bn' ? 'bn' : 'en';
  return (
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      className={`${moonscape.variable} ${cascadiaCode.variable} ${spaceGrotesk.variable} ${spaceMono.variable} ${notoSansBengali.variable}`}
    >
      <body data-language={locale} className="font-sans antialiased bg-arena-950 text-zinc-100 min-h-screen flex flex-col">
        <ScrollEnhancements />
        {children}
      </body>
    </html>
  );
}
