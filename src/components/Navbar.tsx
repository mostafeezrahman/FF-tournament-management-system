import Image from 'next/image';
import Link from 'next/link';
import { CalendarClock, ClipboardList, Newspaper, ShieldCheck, Trophy } from 'lucide-react';
import { translate, type Locale } from '@/lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MobileNavigationMenu } from './MobileNavigationMenu';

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

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <nav aria-label={translate(locale, 'Primary Navigation')} className="hidden items-center gap-1.5 lg:flex lg:gap-3">
            <Link
              href="/news"
              className={`inline-flex min-h-11 items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider transition-colors sm:text-xs lg:text-sm ${overlay ? 'text-zinc-200 hover:text-[#ff3b4e]' : 'text-slate-300 hover:text-volt-400'}`}
            >
              <Newspaper className="h-4 w-4" aria-hidden="true" />
              {translate(locale, 'News & Updates')}
            </Link>
            <Link
              href="/timeline"
              className={`inline-flex min-h-11 items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider transition-colors sm:text-xs lg:text-sm ${overlay ? 'text-zinc-200 hover:text-[#ff3b4e]' : 'text-slate-300 hover:text-volt-400'}`}
            >
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              {translate(locale, 'Battle Timeline')}
            </Link>
            <Link
              href="/leaderboard"
              className={`inline-flex min-h-11 items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider transition-colors sm:text-xs lg:text-sm ${overlay ? 'text-zinc-200 hover:text-[#ff3b4e]' : 'text-slate-300 hover:text-volt-400'}`}
            >
              <Trophy className="h-4 w-4" aria-hidden="true" />
              {translate(locale, 'Leaderboard')}
            </Link>
            <Link
              href="/register"
              className={`inline-flex min-h-11 items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider transition-colors sm:text-xs lg:text-sm ${overlay ? 'text-zinc-200 hover:text-[#ff3b4e]' : 'text-slate-300 hover:text-volt-400'}`}
            >
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              {translate(locale, 'Register & Status')}
            </Link>
            <Link
              href="/manager/login"
              className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded border px-2.5 text-[11px] font-semibold uppercase tracking-wider transition-colors sm:text-xs lg:text-sm ${overlay ? 'border-white/25 text-zinc-200 hover:border-[#ff3b4e]/60 hover:text-[#ff3b4e]' : 'border-slate-700/80 text-slate-400 hover:border-trophy-400/50 hover:text-trophy-400'}`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {translate(locale, 'Control Room')}
            </Link>
          </nav>
          <MobileNavigationMenu locale={locale} overlay={overlay} />
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
