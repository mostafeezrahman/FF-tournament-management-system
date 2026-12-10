import Link from 'next/link';
import { ArrowRight, CalendarClock, Clock, Ticket, Trophy } from 'lucide-react';
import { PublicTournamentConfig } from '@/lib/types';
import { CountdownTimer } from './CountdownTimer';
import { HeroInteraction } from './hero/HeroInteraction';
import { HeroBackground } from './hero/HeroBackground';
import { HeroTypography } from './hero/HeroTypography';
import { CharacterOverlay } from './hero/CharacterOverlay';
import { translate, type Locale } from '@/lib/i18n';

export function HeroBanner({ config, locale = 'en' }: { config: PublicTournamentConfig; locale?: Locale }) {
  const enabledFees = config.enabledModes
    .map((m) => ({ mode: m, fee: config.fees[m] }))
    .filter((item) => typeof item.fee === 'number' && item.fee >= 0);

  const entryFeeLabel = (() => {
    if (enabledFees.length === 0) return 'TBA';
    const values = enabledFees.map((f) => f.fee);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return min === max ? `${min} BDT` : `${min}–${max} BDT`;
  })();

  const entryFeeSub =
    enabledFees.length > 0
      ? enabledFees.map((f) => `${f.mode.slice(0, 2)} ${f.fee}`).join(' • ')
      : translate(locale, 'Check modes below');

  const statusDot = config.registrationStatus === 'OPEN'
    ? { label: translate(locale, 'OPEN'), cls: 'bg-[#e11d38]/25 text-[#ff4d63] border-[#ff3b4e]/50' }
    : config.registrationStatus === 'CLOSED'
      ? { label: translate(locale, 'CLOSED'), cls: 'bg-zinc-700/50 text-zinc-300 border-zinc-500/50' }
      : { label: translate(locale, 'SETUP'), cls: 'bg-amber-400/15 text-amber-200 border-amber-400/40' };

  return (
    <HeroInteraction className="relative w-full overflow-hidden bg-[#050507] border-b border-red-900/40">
      {/* Main cinematic stage: Background (z-0), Typography (z-1), Characters (z-2), Left Mini HUD (z-3) */}
      <div className="relative w-full h-[440px] sm:h-[520px] md:h-[740px] lg:h-[100svh] lg:min-h-[700px] lg:max-h-[960px]">
        <HeroBackground />
        <HeroTypography />
        <CharacterOverlay />

        {/* Desktop & Tablet Left Mini Section: Prize Pool, Entry Fee, Timer, CTA */}
        <div
          className="hidden md:block pointer-events-auto absolute left-6 lg:left-10 xl:left-14 bottom-[15%] lg:bottom-[15.5%] z-[3] w-[250px] lg:w-[285px] xl:w-[310px] clip-corner bg-black/65 backdrop-blur-md border border-red-500/35 p-3.5 lg:p-4 shadow-[0_12px_40px_rgba(0,0,0,0.8)] space-y-3 animate-hero-reveal"
          style={{ animationDelay: '180ms' }}
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-200 truncate">
              {config.tournamentName}
            </span>
            <span className={`shrink-0 px-2 py-0.5 rounded border text-[9px] font-mono font-bold uppercase tracking-wider ${statusDot.cls}`}>
              {statusDot.label}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-black/65 border border-white/10 rounded p-2">
              <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
                {translate(locale, 'Prize Pool')}
              </div>
              <div className="font-display text-base lg:text-lg font-bold text-amber-400 mt-0.5 truncate">
                {config.prizePool || 'TBA'}
              </div>
            </div>

            <div className="bg-black/65 border border-white/10 rounded p-2">
              <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                <Ticket className="w-3 h-3 text-[#ff3b4e] shrink-0" />
                {translate(locale, 'Entry Fee')}
              </div>
              <div className="font-display text-base lg:text-lg font-bold text-white mt-0.5 truncate">
                {entryFeeLabel}
              </div>
              <div className="text-[9px] font-mono text-zinc-400 truncate">{entryFeeSub}</div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              <Clock className="w-3 h-3 text-[#ff3b4e]" />
              {translate(locale, 'Match Countdown')}
            </div>
            <CountdownTimer targetIso={config.tournamentStartIso} variant="crimson" paused={config.registrationStatus !== 'OPEN'} locale={locale} />
          </div>

          <div className="pt-0.5 flex flex-col gap-1.5">
            {config.registrationStatus === 'OPEN' ? (
              <Link
                href="/register"
                className="clip-cta w-full inline-flex items-center justify-center gap-2 bg-[#e11d38] hover:bg-[#ff2a40] text-white font-display font-bold uppercase tracking-wider text-sm py-2.5 px-4 shadow-[0_0_24px_rgba(225,29,56,0.45)] transition-all active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {translate(locale, 'Join Tournament')}
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <Link
                href="/register"
                className="clip-cta w-full inline-flex items-center justify-center gap-2 bg-[#e11d38] hover:bg-[#ff2a40] text-white font-display font-bold uppercase tracking-wider text-sm py-2.5 px-4 shadow-[0_0_20px_rgba(225,29,56,0.35)] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {translate(locale, 'Register & Status')}
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
            <Link
              href="/timeline"
              className="w-full inline-flex items-center justify-center gap-2 border border-white/15 bg-black/40 px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-300 transition-colors hover:border-[#ff3b4e]/60 hover:text-[#ff6b7a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b4e]"
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              {translate(locale, 'Battle Timeline')}
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Mini Section below the character floor (< md) */}
      <div className="md:hidden relative z-[3] px-4 py-5 bg-gradient-to-b from-[#0b0306] via-[#070406] to-[#050507] border-t border-red-500/20">
        <div className="clip-corner bg-black/65 border border-red-500/35 p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-100 truncate">
              {config.tournamentName}
            </span>
            <span className={`shrink-0 px-2 py-0.5 rounded border text-[9px] font-mono font-bold uppercase tracking-wider ${statusDot.cls}`}>
              {statusDot.label}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-black/65 border border-white/10 rounded p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                <Trophy className="w-3 h-3 text-amber-400" />
                {translate(locale, 'Prize Pool')}
              </div>
              <div className="font-display text-lg font-bold text-amber-400 mt-0.5">
                {config.prizePool || 'TBA'}
              </div>
            </div>

            <div className="bg-black/65 border border-white/10 rounded p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                <Ticket className="w-3 h-3 text-[#ff3b4e]" />
                {translate(locale, 'Entry Fee')}
              </div>
              <div className="font-display text-lg font-bold text-white mt-0.5">
                {entryFeeLabel}
              </div>
              <div className="text-[9px] font-mono text-zinc-400 truncate">{entryFeeSub}</div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              <Clock className="w-3 h-3 text-[#ff3b4e]" />
              {translate(locale, 'Match Countdown')}
            </div>
            <CountdownTimer targetIso={config.tournamentStartIso} variant="crimson" paused={config.registrationStatus !== 'OPEN'} locale={locale} />
          </div>

          <Link
            href="/register"
            className="clip-cta w-full inline-flex items-center justify-center gap-2 bg-[#e11d38] hover:bg-[#ff2a40] text-white font-display font-bold uppercase tracking-wider text-sm py-3 px-4 shadow-[0_0_20px_rgba(225,29,56,0.4)]"
          >
            {config.registrationStatus === 'OPEN' ? translate(locale, 'Join Tournament') : translate(locale, 'Register & Status')}
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/timeline"
            className="w-full inline-flex items-center justify-center gap-2 border border-white/15 bg-black/40 px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-300 transition-colors hover:border-[#ff3b4e]/60 hover:text-[#ff6b7a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3b4e]"
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            {translate(locale, 'Battle Timeline')}
          </Link>
        </div>
      </div>
    </HeroInteraction>
  );
}
