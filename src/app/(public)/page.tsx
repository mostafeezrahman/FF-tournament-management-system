import Link from 'next/link';
import { cookies } from 'next/headers';
import { Wrench } from 'lucide-react';
import { isBackendConfigured } from '@/lib/appsScript';
import { getPublicConfigResponse } from '@/lib/publicConfig';
import { normalizeTournamentName } from '@/lib/types';
import { Navbar } from '@/components/Navbar';
import { HeroBanner } from '@/components/HeroBanner';
import { AnnouncementBanner } from '@/components/AnnouncementBanner';
import { TournamentRulesPayment, TournamentSupport } from '@/components/TournamentRulesPayment';
import { translate, type Locale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const locale: Locale = (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
  if (!isBackendConfigured()) {
    return (
      <>
        <Navbar tournamentName="Baliadangi BOOYAH Cup R1" locale={locale} />
        <main className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center space-y-5">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-trophy-500/15 border border-trophy-400/40 text-trophy-400">
            <Wrench className="w-7 h-7" />
          </div>
          <h1 className="font-display text-3xl sm:text-5xl uppercase font-bold text-white">
            {translate(locale, 'Event Information Coming Soon')}
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            {translate(locale, 'This tournament portal has been deployed, but the organizer has not yet connected the backend Google Apps Script (`APPS_SCRIPT_URL` / `APPS_SCRIPT_INTERNAL_SECRET`). Registration and payment claims are disabled until configuration is completed.')}
          </p>
          <div className="pt-2">
            <Link
              href="/manager/login"
              className="inline-flex items-center gap-2 bg-arena-800 hover:bg-arena-700 border border-slate-700 text-white text-sm font-semibold uppercase tracking-wider px-5 py-2.5 rounded"
            >
              {translate(locale, 'Organizer Control Room')}
            </Link>
          </div>
        </main>
      </>
    );
  }

  const res = await getPublicConfigResponse();

  if (!res.ok || !res.data) {
    return (
      <>
        <Navbar tournamentName="Baliadangi BOOYAH Cup R1" locale={locale} />
        <main className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="font-display text-3xl uppercase font-bold text-white">
            {translate(locale, 'Tournament Feed Temporarily Unavailable')}
          </h1>
          <p className="text-slate-400 text-sm">
            {translate(locale, res.error || 'Unable to load live event details from the tournament sheet.')}
          </p>
        </main>
      </>
    );
  }

  const cfg = res.data;
  cfg.tournamentName = normalizeTournamentName(cfg.tournamentName);
  const announcement = (locale === 'bn' ? cfg.announcementBn : cfg.announcement) || '';

  return (
    <div className="relative flex-1 flex flex-col">
      <Navbar tournamentName={cfg.tournamentName} eventLogoUrl={cfg.eventLogoUrl} overlay locale={locale} />

      <main className="flex-1">
        <HeroBanner config={cfg} locale={locale} />

        <TournamentRulesPayment config={cfg} locale={locale} />

        {announcement && (
          <AnnouncementBanner
            announcement={announcement}
            locale={locale}
          />
        )}

        <section className="max-w-6xl mx-auto px-4 py-12 space-y-6">
          <div className="flex items-end justify-between border-b border-zinc-800 pb-3">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-volt-400">{translate(locale, 'COMPETITIVE DIVISIONS')}</span>
              <h2 className="font-display text-3xl sm:text-4xl uppercase font-bold text-white">
                {translate(locale, 'Tournament Modes & Entry Fees')}
              </h2>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {(['SOLO', 'DUO', 'SQUAD'] as const).map((mode) => {
              const enabled = cfg.enabledModes.includes(mode);
              const max = cfg.maxSlots[mode] || 0;
              const reg = cfg.registeredCounts[mode] || 0;
              const left = Math.max(0, max - reg);

              return (
                <div
                  key={mode}
                  className={`glass-surface p-6 flex flex-col justify-between ${
                    enabled
                      ? 'hover:border-volt-400/60'
                      : 'opacity-60'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-3xl font-bold uppercase text-white">{mode}</span>
                      <span className="font-display text-xl font-bold text-trophy-400">
                        {cfg.fees[mode]} BDT
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      {mode === 'SOLO' && translate(locale, '1 Player per slot • Individual Battle Royale')}
                      {mode === 'DUO' && translate(locale, '2 Players per team • Coordinated Duo')}
                      {mode === 'SQUAD' && translate(locale, '4 Starting Players + 1 Optional Sub')}
                    </p>
                  </div>

                  <div className="pt-5 mt-5 border-t border-zinc-800 space-y-3">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-zinc-400">{translate(locale, 'REGISTERED: {reg} / {max}', { reg, max })}</span>
                      <span className={left > 0 && enabled ? 'text-volt-400' : 'text-rose-400'}>
                        {!enabled ? translate(locale, 'DISABLED') : left > 0 ? translate(locale, '{left} SLOTS OPEN', { left }) : translate(locale, 'FULL')}
                      </span>
                    </div>
                    {enabled && cfg.registrationStatus === 'OPEN' && left > 0 && (
                      <Link
                        href="/register"
                        className="clip-cta block text-center bg-volt-500 hover:bg-volt-400 text-white font-display font-bold uppercase tracking-wider py-2.5 text-sm shadow-[0_0_20px_rgba(225,29,56,0.3)] transition-colors"
                      >
                        {translate(locale, 'Register {mode}', { mode })}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <TournamentSupport config={cfg} locale={locale} />
      </main>
    </div>
  );
}
