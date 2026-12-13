'use client';

import { usePublicLocale } from './PublicLocaleProvider';

export function LanguageSwitcher() {
  const { locale, setLocale } = usePublicLocale();

  return (
    <div
      role="group"
      aria-label={locale === 'en' ? 'Language' : 'ভাষা'}
      className="inline-flex h-9 shrink-0 items-center rounded-full border border-volt-400/30 bg-arena-950/75 p-1"
    >
      <button
        type="button"
        aria-pressed={locale === 'en'}
        onClick={() => setLocale('en')}
        className={`h-7 min-w-9 rounded-full px-2 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-300 ${
          locale === 'en' ? 'bg-volt-500 text-white shadow-[0_0_14px_rgba(225,29,56,.35)]' : 'text-slate-300 hover:text-white'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        aria-pressed={locale === 'bn'}
        onClick={() => setLocale('bn')}
        className={`h-7 min-w-10 rounded-full px-2 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-300 ${
          locale === 'bn' ? 'bg-volt-500 text-white shadow-[0_0_14px_rgba(225,29,56,.35)]' : 'text-slate-300 hover:text-white'
        }`}
      >
        বাংলা
      </button>
    </div>
  );
}
