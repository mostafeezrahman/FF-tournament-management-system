import Link from 'next/link';
import Image from 'next/image';
import { Megaphone, Shield, CreditCard, PhoneCall, Wrench } from 'lucide-react';
import { callAppsScript, isBackendConfigured } from '@/lib/appsScript';
import { PublicTournamentConfig } from '@/lib/types';
import { normalizeTournamentName } from '@/lib/types';
import { Navbar } from '@/components/Navbar';
import { HeroBanner } from '@/components/HeroBanner';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  if (!isBackendConfigured()) {
    return (
      <>
        <Navbar tournamentName="Baliadangi BOOYAH Cup R1" />
        <main className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center space-y-5">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-trophy-500/15 border border-trophy-400/40 text-trophy-400">
            <Wrench className="w-7 h-7" />
          </div>
          <h1 className="font-display text-3xl sm:text-5xl uppercase font-bold text-white">
            Event Information Coming Soon
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            This tournament portal has been deployed, but the organizer has not yet connected the backend Google Apps Script (`APPS_SCRIPT_URL` / `APPS_SCRIPT_INTERNAL_SECRET`). Registration and payment claims are disabled until configuration is completed.
          </p>
          <div className="pt-2">
            <Link
              href="/manager/login"
              className="inline-flex items-center gap-2 bg-arena-800 hover:bg-arena-700 border border-slate-700 text-white text-sm font-semibold uppercase tracking-wider px-5 py-2.5 rounded"
            >
              Organizer Control Room
            </Link>
          </div>
        </main>
      </>
    );
  }

  const res = await callAppsScript<PublicTournamentConfig>('public.getConfig');

  if (!res.ok || !res.data) {
    return (
      <>
        <Navbar tournamentName="Baliadangi BOOYAH Cup R1" />
        <main className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="font-display text-3xl uppercase font-bold text-white">
            Tournament Feed Temporarily Unavailable
          </h1>
          <p className="text-slate-400 text-sm">
            {res.error || 'Unable to load live event details from the tournament sheet.'}
          </p>
        </main>
      </>
    );
  }

  const cfg = res.data;
  cfg.tournamentName = normalizeTournamentName(cfg.tournamentName);

  return (
    <div className="relative flex-1 flex flex-col">
      <Navbar tournamentName={cfg.tournamentName} eventLogoUrl={cfg.eventLogoUrl} overlay />

      <main className="flex-1">
        <HeroBanner config={cfg} />

        {cfg.announcement && (
          <section aria-label="Tournament Announcement" className="bg-volt-500/10 border-b border-volt-400/25">
            <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-start sm:items-center gap-3">
              <Megaphone className="w-5 h-5 text-volt-400 shrink-0 mt-0.5 sm:mt-0" />
              <p className="text-sm text-slate-100 font-medium">{cfg.announcement}</p>
            </div>
          </section>
        )}

        <section className="max-w-6xl mx-auto px-4 py-12 space-y-6">
          <div className="flex items-end justify-between border-b border-zinc-800 pb-3">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-volt-400">COMPETITIVE DIVISIONS</span>
              <h2 className="font-display text-3xl sm:text-4xl uppercase font-bold text-white">
                Tournament Modes & Entry Fees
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
                  className={`clip-corner border p-6 flex flex-col justify-between ${
                    enabled
                      ? 'bg-arena-900 border-red-500/30'
                      : 'bg-arena-900/40 border-zinc-800/70 opacity-60'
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
                      {mode === 'SOLO' && '1 Player per slot • Individual Battle Royale'}
                      {mode === 'DUO' && '2 Players per team • Coordinated Duo'}
                      {mode === 'SQUAD' && '4 Starting Players + 1 Optional Sub'}
                    </p>
                  </div>

                  <div className="pt-5 mt-5 border-t border-zinc-800 space-y-3">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-zinc-400">REGISTERED: {reg} / {max}</span>
                      <span className={left > 0 && enabled ? 'text-volt-400' : 'text-rose-400'}>
                        {!enabled ? 'DISABLED' : left > 0 ? `${left} SLOTS OPEN` : 'FULL'}
                      </span>
                    </div>
                    {enabled && cfg.registrationStatus === 'OPEN' && left > 0 && (
                      <Link
                        href="/register"
                        className="clip-cta block text-center bg-volt-500 hover:bg-volt-400 text-white font-display font-bold uppercase tracking-wider py-2.5 text-sm shadow-[0_0_20px_rgba(225,29,56,0.3)] transition-colors"
                      >
                        Register {mode}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 pb-16 grid lg:grid-cols-2 gap-6">
          <div className="clip-corner bg-arena-900 border border-red-950/60 p-6 space-y-4">
            <div className="flex items-center gap-2 text-volt-400">
              <Shield className="w-5 h-5" />
              <h2 className="font-display text-2xl uppercase font-bold text-white">Tournament Rules</h2>
            </div>
            <div className="text-sm text-zinc-300 whitespace-pre-line leading-relaxed">
              {cfg.rulesText || 'Standard fair-play community rules apply.'}
            </div>
          </div>

          <div className="clip-corner bg-arena-900 border border-red-950/60 p-6 space-y-4">
            <div className="flex items-center gap-2 text-trophy-400">
              <CreditCard className="w-5 h-5" />
              <h2 className="font-display text-2xl uppercase font-bold text-white">Payment & Support</h2>
            </div>
            <p className="text-sm text-zinc-300 whitespace-pre-line">{cfg.paymentInstructions}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex h-20 items-center justify-center overflow-hidden rounded border border-pink-500/30 bg-white">
                <Image
                  src="/images/payment_methods/bkash2848.jpg"
                  alt="bKash"
                  width={240}
                  height={160}
                  unoptimized
                  loading="eager"
                  className="h-[80px] w-[135px] object-contain"
                />
              </div>
              <div className="flex h-20 items-center justify-center overflow-hidden rounded border border-orange-500/30 bg-white">
                <Image
                  src="/images/payment_methods/Nagad-Horizontal-Logo.wine.svg"
                  alt="Nagad"
                  width={240}
                  height={120}
                  unoptimized
                  loading="eager"
                  className="h-[70px] w-[145px] max-w-none object-contain"
                />
              </div>
            </div>
            {cfg.contactInfo && (
              <div className="flex items-start gap-2 pt-2 text-xs text-zinc-400 border-t border-zinc-800">
                <PhoneCall className="w-4 h-4 text-volt-400 shrink-0 mt-0.5" />
                <span>{cfg.contactInfo}</span>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-red-950/60 bg-arena-950 py-8">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>
            {cfg.tournamentName} — Independent community event. Not affiliated with or endorsed by Garena.
          </p>
          <Link href="/manager/login" className="text-zinc-400 hover:text-volt-400 transition-colors">
            Organizer Login
          </Link>
        </div>
      </footer>
    </div>
  );
}
