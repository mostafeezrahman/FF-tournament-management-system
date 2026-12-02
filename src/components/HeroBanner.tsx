'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Calendar, Trophy, Users, ArrowRight } from 'lucide-react';
import { PublicTournamentConfig } from '@/lib/types';
import { CountdownTimer } from './CountdownTimer';

export function HeroBanner({ config }: { config: PublicTournamentConfig }) {
  const [imgError, setImgError] = useState(false);

  const totalMax = config.enabledModes.reduce((sum, m) => sum + (config.maxSlots[m] || 0), 0);
  const totalReg = config.enabledModes.reduce((sum, m) => sum + (config.registeredCounts[m] || 0), 0);
  const remaining = Math.max(0, totalMax - totalReg);

  const formattedDhakaDate = (() => {
    const ms = Date.parse(config.tournamentStartIso);
    if (isNaN(ms)) return 'Date TBA';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms)) + ' (BST / UTC+6)';
  })();

  const statusBadge =
    config.registrationStatus === 'OPEN'
      ? { text: 'REGISTRATION OPEN', cls: 'bg-volt-500/20 text-volt-400 border-volt-400/40' }
      : config.registrationStatus === 'CLOSED'
      ? { text: 'REGISTRATION CLOSED', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/40' }
      : { text: 'EVENT SETUP IN PROGRESS', cls: 'bg-trophy-500/20 text-trophy-400 border-trophy-400/40' };

  return (
    <section className="relative overflow-hidden border-b border-teal-500/20 bg-arena-900">
      {config.heroBannerUrl && !imgError ? (
        <div className="absolute inset-0">
          <img
            src={config.heroBannerUrl}
            alt={`${config.tournamentName} tournament banner`}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-arena-950 via-arena-950/75 to-arena-900/60" />
        </div>
      ) : (
        <div className="absolute inset-0 broadcast-grid">
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-volt-500/15 blur-3xl" />
          <div className="absolute top-1/3 -right-20 w-80 h-80 rounded-full bg-trophy-500/10 blur-3xl" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-arena-950/60 to-arena-950" />
        </div>
      )}

      <div className="relative max-w-6xl mx-auto px-4 py-12 sm:py-16 lg:py-20 grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded border text-xs font-bold tracking-widest uppercase ${statusBadge.cls}`}>
              <span className="h-2 w-2 rounded-full bg-current" />
              {statusBadge.text}
            </span>
            {config.organizerName && (
              <span className="text-xs uppercase tracking-widest text-slate-400 font-semibold">
                HOSTED BY {config.organizerName}
              </span>
            )}
          </div>

          <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-bold uppercase tracking-tight text-white leading-[0.95]">
            {config.tournamentName}
          </h1>

          {config.description && (
            <p className="text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
              {config.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-2">
            {config.registrationStatus === 'OPEN' ? (
              <Link
                href="/register"
                className="clip-cta inline-flex items-center gap-2.5 bg-volt-400 hover:bg-volt-500 text-arena-950 font-display font-bold uppercase tracking-wider text-lg px-7 py-3.5 transition-transform active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Join Tournament
                <ArrowRight className="w-5 h-5" />
              </Link>
            ) : (
              <Link
                href="/register#lookup"
                className="clip-cta inline-flex items-center gap-2 bg-arena-800 hover:bg-arena-700 border border-teal-500/30 text-white font-display font-bold uppercase tracking-wider text-base px-6 py-3.5 transition-colors"
              >
                Check Team Status
              </Link>
            )}
            <Link
              href="/register#lookup"
              className="text-sm font-semibold uppercase tracking-wider text-volt-400 hover:text-white underline underline-offset-4 px-2 py-2"
            >
              Already Registered? Lookup Status
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="clip-corner bg-arena-900/95 border border-teal-500/30 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="font-display uppercase tracking-widest text-xs text-volt-400 font-bold">
                LIVE MATCH BRIEFING
              </span>
              <span className="text-xs text-slate-400 font-mono">ASIA/DHAKA</span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-arena-950/80 border border-slate-800 rounded p-3">
                <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-400">
                  <Trophy className="w-3.5 h-3.5 text-trophy-400" />
                  Prize Pool
                </div>
                <div className="font-display text-2xl font-bold text-trophy-400 mt-1">
                  {config.prizePool || 'TBA'}
                </div>
              </div>

              <div className="bg-arena-950/80 border border-slate-800 rounded p-3">
                <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-400">
                  <Users className="w-3.5 h-3.5 text-volt-400" />
                  Remaining Slots
                </div>
                <div className="font-display text-2xl font-bold text-white mt-1">
                  {remaining} <span className="text-sm font-normal text-slate-400">/ {totalMax}</span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400">
                <Calendar className="w-3.5 h-3.5 text-volt-400" />
                Kickoff Schedule
              </div>
              <p className="text-sm font-semibold text-white">{formattedDhakaDate}</p>
            </div>

            <div className="pt-1">
              <div className="text-xs uppercase tracking-wider text-slate-400 mb-2">Countdown to Start</div>
              <CountdownTimer targetIso={config.tournamentStartIso} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
