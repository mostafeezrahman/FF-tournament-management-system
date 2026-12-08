'use client';

import { createContext, useContext, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from '@/lib/i18n';

const LocaleContext = createContext<{ locale: Locale; setLocale: (locale: Locale) => void } | null>(null);

export function PublicLocaleProvider({ children, initialLocale }: { children: React.ReactNode; initialLocale: Locale }) {
  const [locale, setCurrentLocale] = useState(initialLocale);
  const router = useRouter();

  const setLocale = (nextLocale: Locale) => {
    setCurrentLocale(nextLocale);
    document.cookie = `bbc-language=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = nextLocale;
    document.body.dataset.language = nextLocale;
    router.refresh();
  };

  return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>;
}

export function usePublicLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('usePublicLocale must be used within PublicLocaleProvider');
  return context;
}
