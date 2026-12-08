'use client';

import { Languages, Sparkles } from 'lucide-react';
import { usePublicLocale } from './PublicLocaleProvider';

export function LanguageSwitcher() {
  const { locale, setLocale } = usePublicLocale();
  const nextLocale = locale === 'en' ? 'bn' : 'en';

  return (
    <button
      type="button"
      onClick={() => setLocale(nextLocale)}
      aria-label={locale === 'en' ? 'Switch language to Bengali' : 'ভাষা ইংরেজিতে পরিবর্তন করুন'}
      title={locale === 'en' ? 'Switch language to Bengali' : 'Switch language to English'}
      className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded border border-slate-600 text-white transition-colors hover:border-volt-400 hover:text-volt-300"
    >
      <Languages className="h-[18px] w-[18px]" aria-hidden="true" />
      <Sparkles className="absolute right-1 top-1 h-2.5 w-2.5 text-volt-300" aria-hidden="true" />
    </button>
  );
}
