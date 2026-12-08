import Image from 'next/image';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { translate, type Locale } from '@/lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';

interface NavbarProps {
  tournamentName?: string;
  eventLogoUrl?: string;
  overlay?: boolean;
  locale?: Locale;
}

export function Navbar({ tournamentName, eventLogoUrl, overlay = false, locale = 'en' }: NavbarProps) {
  const customLogo = !overlay && eventLogoUrl ? eventLogoUrl : null;

  return (
    <header
      className={
        overlay
          ? 'absolute top-0 inset-x-0 z-50 bg-transparent'
          : 'sticky top-0 z-40 border-b border-red-500/20 bg-arena-950/90 backdrop-blur-md'
      }
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 h-[4.25rem] sm:h-20 flex items-center justify-between gap-2 sm:gap-3">
        <Link
          href="/"
          aria-label={tournamentName || 'Baliadangi Booyah Community Home'}
          className={`flex items-center gap-2 sm:gap-3 min-w-0 group focus:outline-none focus-visible:ring-2 rounded ${
            overlay ? 'focus-visible:ring-[#ff3b4e]' : 'focus-visible:ring-volt-400'
          }`}
        >
          {customLogo ? (
            <Image
              src={customLogo}
              alt={`${tournamentName || 'BBC Esports'} logo`}
              width={36}
              height={36}
              sizes="36px"
              className="h-9 w-9 object-contain rounded border border-red-500/30 bg-arena-900 p-1"
            />
          ) : (
            <Image
              src="/images/logos/bbc-logo.png"
              alt="Baliadangi BOOYAH Community logo"
              width={720}
              height={276}
              priority
              className={`h-7 sm:h-8 w-auto object-contain shrink-0 transition-transform duration-200 group-hover:scale-[1.02] ${
                overlay ? 'drop-shadow-[0_2px_14px_rgba(255,34,59,0.4)]' : ''
              }`}
            />
          )}
        </Link>

        <nav aria-label={translate(locale, 'Primary Navigation')} className="flex items-center gap-1.5 sm:gap-4 shrink-0">
          <Link
            href="/register"
            className={`inline-flex min-h-11 items-center text-[11px] sm:text-sm font-semibold uppercase tracking-wider px-2 sm:px-2.5 transition-colors ${
              overlay
                ? 'text-zinc-200 hover:text-[#ff3b4e]'
                : 'text-slate-300 hover:text-volt-400'
            }`}
          >
            {translate(locale, 'Register & Status')}
          </Link>
          <Link
            href="/manager/login"
            className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 text-[11px] sm:text-xs font-semibold uppercase tracking-wider rounded px-2.5 sm:min-w-0 sm:px-2.5 sm:justify-start transition-colors ${
              overlay
                ? 'text-zinc-200 hover:text-[#ff3b4e] border border-white/25 hover:border-[#ff3b4e]/60 bg-transparent'
                : 'text-slate-400 hover:text-trophy-400 border border-slate-700/80 hover:border-trophy-400/50'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span className="hidden sm:inline">{translate(locale, 'Control Room')}</span>
          </Link>
          <LanguageSwitcher />
        </nav>
      </div>
    </header>
  );
}
