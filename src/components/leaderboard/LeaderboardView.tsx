'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Crown,
  Flame,
  MapPin,
  Medal,
  Radio,
  Skull,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameMode } from '@/lib/types';
import {
  LEADERBOARD_MODES,
  type PublicLeaderboardFragger,
  type PublicLeaderboardMatch,
  type PublicLeaderboardSnapshot,
  type PublicLeaderboardStanding,
} from '@/lib/leaderboardTypes';
import { formatMatchLabel } from '@/lib/leaderboard';

type ViewTab = 'standings' | 'fraggers' | 'matches';

type LeaderboardViewProps = {
  snapshot: PublicLeaderboardSnapshot;
  mode: GameMode;
  onModeChange?: (mode: GameMode) => void;
  previousRanks?: Partial<Record<GameMode, Record<string, number>>>;
  flashingEntryIds?: Partial<Record<GameMode, readonly string[]>>;
  updatedAt?: string | null;
  variant?: 'full' | 'preview';
};

const MODE_LABEL: Record<GameMode, string> = {
  SOLO: 'Solo',
  DUO: 'DUO',
  SQUAD: 'Squad',
};

function formatPoints(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatUpdated(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

function CountUpPoints({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);
  const firstRender = useRef(true);

  useEffect(() => {
    const from = firstRender.current ? 0 : previous.current;
    const to = value;
    firstRender.current = false;
    previous.current = value;

    if (from === to) {
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const reducedFrame = window.requestAnimationFrame(() => setDisplay(to));
      return () => window.cancelAnimationFrame(reducedFrame);
    }

    let frame = 0;
    const startedAt = performance.now();
    const duration = 850;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (to - from) * eased);
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value]);

  return <>{formatPoints(display)}</>;
}

function ModeSwitcher({
  snapshot,
  mode,
  onModeChange,
  locked,
}: {
  snapshot: PublicLeaderboardSnapshot;
  mode: GameMode;
  onModeChange?: (mode: GameMode) => void;
  locked: boolean;
}) {
  return (
    <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-white/10 bg-black/35 p-1.5">
      {LEADERBOARD_MODES.map((item) => {
        const active = item === mode;
        const available = snapshot.modes[item].hasPublishedMatches;
        const interactive = available && !locked;
        return (
          <button
            key={item}
            type="button"
            aria-pressed={active}
            aria-disabled={!interactive}
            tabIndex={interactive ? 0 : -1}
            disabled={!available}
            title={
              !available
                ? `${MODE_LABEL[item]} standings will appear after the first published match.`
                : locked
                  ? 'The public preview follows the mode selected above.'
                  : undefined
            }
            onClick={() => {
              if (interactive) onModeChange?.(item);
            }}
            className={`relative inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md px-2 font-booyah text-base uppercase tracking-wider transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 disabled:cursor-not-allowed disabled:opacity-35 sm:text-lg ${
              active
                ? 'bg-volt-500 text-white shadow-[0_0_20px_rgba(225,29,56,0.35)]'
                : 'text-zinc-400 hover:bg-white/5 hover:text-white'
            } ${locked && !active ? 'opacity-55' : ''} ${locked ? 'cursor-default' : ''}`}
          >
            {active && available && (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300" aria-hidden="true" />
            )}
            {MODE_LABEL[item]}
          </button>
        );
      })}
    </div>
  );
}

function Podium({
  standings,
  tab,
}: {
  standings: PublicLeaderboardStanding[];
  tab: ViewTab;
}) {
  const [first, second, third] = standings;
  const [selectedStanding, setSelectedStanding] = useState<PublicLeaderboardStanding | null>(null);

  useEffect(() => {
    if (!selectedStanding) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedStanding(null);
    };
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedStanding]);

  const cards = [
    {
      standing: second,
      place: 2 as const,
      order: 'order-1',
      badge: 'bg-zinc-800/80 text-zinc-300 border-zinc-500/40',
      shell: 'from-zinc-400/20 via-zinc-800/40 to-black/80 border-zinc-400/40 shadow-[0_4px_20px_rgba(0,0,0,0.5)]',
      accent: 'text-zinc-200',
      label: '2ND',
      rankBg: 'from-zinc-300 to-zinc-500 text-black',
      height: 'mt-3 min-h-[11rem] sm:mt-8 sm:min-h-[16rem]',
      nameSize: 'text-sm sm:text-xl',
      scoreSize: 'text-xl sm:text-3xl',
      icon: Medal,
    },
    {
      standing: first,
      place: 1 as const,
      order: 'order-2',
      badge: 'bg-amber-500/20 text-trophy-400 border-trophy-400/50 shadow-[0_0_12px_rgba(251,191,36,0.3)]',
      shell: 'from-trophy-400/30 via-amber-950/40 to-black/90 border-trophy-400/80 shadow-[0_0_30px_rgba(251,191,36,0.25)] ring-1 ring-trophy-400/60 z-10',
      accent: 'text-trophy-400',
      label: '1ST',
      rankBg: 'from-amber-300 to-trophy-400 text-black',
      height: 'min-h-[13rem] pb-1 sm:min-h-[19rem] sm:pb-3',
      nameSize: 'text-base sm:text-2xl',
      scoreSize: 'text-2xl sm:text-4xl',
      icon: Crown,
    },
    {
      standing: third,
      place: 3 as const,
      order: 'order-3',
      badge: 'bg-amber-900/40 text-amber-500 border-amber-600/40',
      shell: 'from-amber-700/20 via-zinc-900/40 to-black/80 border-amber-600/35 shadow-[0_4px_20px_rgba(0,0,0,0.5)]',
      accent: 'text-amber-500',
      label: '3RD',
      rankBg: 'from-amber-600 to-orange-700 text-white',
      height: 'mt-5 min-h-[9.5rem] sm:mt-12 sm:min-h-[14rem]',
      nameSize: 'text-[13px] sm:text-lg',
      scoreSize: 'text-lg sm:text-2xl',
      icon: Medal,
    },
  ];

  return (
    <>
      <div className={`grid grid-cols-3 gap-1.5 sm:gap-3.5 items-end pt-2 ${tab !== 'standings' ? 'hidden' : ''}`}>
        {cards.map((card) => {
          const Icon = card.icon;
          const standing = card.standing;
          return (
            <div
              key={card.place}
              onClick={() => standing && setSelectedStanding(standing)}
              className={`clip-corner relative flex flex-col justify-between border bg-gradient-to-b p-2 sm:p-4 min-w-0 flex-1 backdrop-blur-md rounded-t-lg transition-all duration-300 ${
                standing ? 'cursor-pointer hover:scale-[1.02] hover:border-volt-400/60' : ''
              } ${card.shell} ${card.order} ${card.height}`}
            >
              {/* Top Badge & Header */}
              <div className="flex items-center justify-between gap-1 pb-1 sm:pb-2 border-b border-white/10">
                <span className={`inline-flex items-center gap-0.5 rounded px-1 sm:px-1.5 py-0.5 font-mono text-[9px] sm:text-[11px] font-black uppercase tracking-wider border ${card.badge}`}>
                  {card.label}
                </span>
                <div className={`p-0.5 sm:p-1 rounded-full bg-white/5 border border-white/10 shrink-0`}>
                  <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${card.accent}`} aria-hidden="true" />
                </div>
              </div>

              {standing ? (
                <div className="flex flex-col flex-1 justify-between">
                  {/* Team Name Only (Normal view) */}
                  <div className="my-2 sm:my-3 text-center sm:text-left">
                    <p className={`font-display ${card.nameSize} font-black uppercase tracking-wide text-white truncate drop-shadow-sm`}>
                      {standing.entryName}
                    </p>
                  </div>

                  {/* Score Section */}
                  <div className="mt-1 pt-1.5 sm:pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-end justify-between gap-1">
                    <div>
                      <span className={`font-booyah ${card.scoreSize} leading-none tracking-tight ${card.accent} drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]`}>
                        <CountUpPoints value={standing.totalPoints} />
                      </span>
                      <span className="ml-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        pts
                      </span>
                    </div>

                    {/* Kills & Booyah Stats */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between text-[9px] sm:text-[10px] font-mono text-zinc-300 gap-1 sm:gap-0.5">
                      <span className="inline-flex items-center gap-0.5 bg-black/40 px-1 py-0.5 rounded border border-white/5">
                        <Skull className="h-2.5 w-2.5 text-zinc-400" aria-hidden="true" />
                        <strong className="text-white">{standing.totalKills}</strong>
                      </span>
                      <span className="inline-flex items-center gap-0.5 bg-black/40 px-1 py-0.5 rounded border border-white/5">
                        <Crown className="h-2.5 w-2.5 text-trophy-400" aria-hidden="true" />
                        <strong className="text-trophy-400">{standing.booyahs}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-4 sm:py-8 text-center flex flex-col items-center justify-center my-auto">
                  <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-zinc-500 font-bold">
                    Awaiting
                  </span>
                  <span className="hidden sm:block mt-1 text-[9px] text-zinc-600">Matches pending</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Popup Modal for Podium Team Info */}
      {selectedStanding && typeof document !== 'undefined' &&
        createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="podium-dialog-title"
          className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setSelectedStanding(null)}
        >
            <div
              className="relative max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-xl border border-white/20 bg-zinc-950 p-5 shadow-2xl shadow-volt-500/10 sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded bg-volt-500/20 text-volt-400 font-booyah text-sm border border-volt-500/40">
                  #{selectedStanding.rank}
                </span>
                <h3 id="podium-dialog-title" className="font-display text-lg font-black uppercase tracking-wider text-white">
                  {selectedStanding.entryName}
                </h3>
              </div>
              <button
                type="button"
                autoFocus
                aria-label="Close team details"
                onClick={() => setSelectedStanding(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs font-black uppercase tracking-wider text-zinc-300 transition-colors hover:bg-rose-500/20 hover:text-rose-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Stats Summary */}
              <div className="grid grid-cols-3 gap-2 rounded-lg bg-black/50 p-3 border border-white/10 text-center font-mono">
                <div>
                  <div className="text-[10px] uppercase text-zinc-500">Points</div>
                  <div className="text-lg font-bold text-trophy-400 font-booyah">{formatPoints(selectedStanding.totalPoints)}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-zinc-500">Kills</div>
                  <div className="text-lg font-bold text-white font-booyah">{selectedStanding.totalKills}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-zinc-500">Booyahs</div>
                  <div className="text-lg font-bold text-volt-400 font-booyah">{selectedStanding.booyahs}</div>
                </div>
              </div>

              {/* Roster / Players */}
              <div>
                <h4 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-volt-400" /> Roster Players ({selectedStanding.players.length})
                </h4>
                <div className="rounded-lg border border-white/10 bg-black/40 p-3 max-h-48 overflow-y-auto space-y-1.5">
                  {selectedStanding.players.length > 0 ? (
                    selectedStanding.players.map((player, idx) => (
                      <div key={idx} className="flex items-center justify-between text-sm font-medium text-white border-b border-white/5 pb-1.5 last:border-0 last:pb-0">
                        <span className="flex items-center gap-2">
                          <span className="text-xs font-mono text-zinc-500">0{idx + 1}</span>
                          {player}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-zinc-500 italic">No players registered yet.</p>
                  )}
                </div>
              </div>

              {/* Additional Match Info */}
              <div className="text-[11px] text-zinc-400 font-mono flex justify-between pt-2 border-t border-white/10">
                <span>Matches Played: <strong className="text-white">{selectedStanding.matchesPlayed}</strong></span>
                <span>Team ID: <strong className="text-white">{selectedStanding.entryId.slice(0, 8)}</strong></span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
  </>
);
}

function StandingRow({
  standing,
  maxPoints,
  previousRank,
  flashing,
}: {
  standing: PublicLeaderboardStanding;
  maxPoints: number;
  previousRank?: number;
  flashing: boolean;
}) {
  const rankChanged = typeof previousRank === 'number' && previousRank !== standing.rank;
  const movedUp = typeof previousRank === 'number' && previousRank > standing.rank;
  const rankDelta = typeof previousRank === 'number' ? Math.abs(previousRank - standing.rank) : 0;
  const barPercent = maxPoints > 0 ? Math.max(4, (standing.totalPoints / maxPoints) * 100) : 0;

  return (
    <li
      className={`relative overflow-hidden rounded-lg border min-w-0 px-2.5 py-2.5 sm:px-3.5 sm:py-3 ${
        standing.rank === 1
          ? 'border-trophy-400/30 bg-trophy-400/[0.055]'
          : 'border-white/10 bg-white/[0.025]'
      } ${flashing ? 'leaderboard-flash' : ''}`}
    >
      <div
        className="absolute inset-y-0 left-0 -z-0 bg-gradient-to-r from-volt-500/20 via-volt-500/[0.06] to-transparent transition-[width] duration-700"
        style={{ width: `${barPercent}%` }}
        aria-hidden="true"
      />
      <div className="relative z-10 grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[2.4rem_minmax(0,1fr)_auto] sm:gap-3">
        <div
          className={`flex h-8 w-8 items-center justify-center rounded border font-booyah text-base sm:h-9 sm:w-9 ${
            standing.rank === 1
              ? 'border-trophy-400/40 bg-trophy-400/15 text-trophy-400'
              : standing.rank <= 3
                ? 'border-zinc-300/25 bg-zinc-300/10 text-zinc-200'
                : 'border-white/10 bg-black/30 text-zinc-400'
          }`}
        >
          {standing.rank}
        </div>

        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="truncate font-display text-sm font-bold uppercase tracking-wide text-white sm:text-base">
              {standing.entryName}
            </p>
            {standing.rank === 1 && <Crown className="h-3.5 w-3.5 shrink-0 text-trophy-400" aria-hidden="true" />}
            {rankChanged && (
              <span
                className={`inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[9px] font-bold ${
                  movedUp ? 'bg-emerald-400/15 text-emerald-300' : 'bg-rose-400/15 text-rose-300'
                }`}
                aria-label={`Rank ${movedUp ? 'up' : 'down'} ${rankDelta} place`}
              >
                {movedUp ? <ArrowUp className="h-2.5 w-2.5" /> : <ArrowDown className="h-2.5 w-2.5" />}
                {rankDelta}
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[9px] text-zinc-500 sm:text-[10px]">
            {standing.players.join(' · ') || 'Roster pending'}
          </p>
        </div>

        <div className="min-w-0 text-right sm:pr-2">
          <div className="flex items-baseline justify-end gap-1">
            <span className="font-booyah text-xl leading-none text-trophy-400 sm:text-2xl">
              {formatPoints(standing.totalPoints)}
            </span>
            <span className="text-[8px] font-bold uppercase tracking-wider text-zinc-500">pts</span>
          </div>
          <div className="mt-1 flex items-center justify-end gap-2 font-mono text-[8px] uppercase tracking-wider text-zinc-400 sm:text-[9px]">
            <span className="inline-flex items-center gap-0.5">
              <Skull className="h-2.5 w-2.5" aria-hidden="true" /> {standing.totalKills}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <Crown className="h-2.5 w-2.5 text-trophy-400" aria-hidden="true" /> {standing.booyahs}
            </span>
            <span className="text-zinc-600">{standing.matchesPlayed}M</span>
          </div>
        </div>
      </div>
    </li>
  );
}

function FraggerRow({ fragger }: { fragger: PublicLeaderboardFragger }) {
  return (
    <li className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2.5 min-w-0">
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded border font-booyah text-base ${
          fragger.rank === 1
            ? 'border-volt-400/40 bg-volt-500/20 text-volt-300'
            : 'border-white/10 bg-black/30 text-zinc-400'
        }`}
      >
        {fragger.rank}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-sm font-bold uppercase tracking-wide text-white">
          {fragger.playerName}
        </p>
        <p className="truncate text-[9px] text-zinc-500">
          {fragger.entryName} · {fragger.matchesPlayed} {fragger.matchesPlayed === 1 ? 'match' : 'matches'}
        </p>
      </div>
      <div className="text-right">
        <div className="font-booyah text-xl leading-none text-volt-300">{fragger.kills}</div>
        <div className="text-[8px] font-bold uppercase tracking-wider text-zinc-500">kills</div>
      </div>
    </li>
  );
}

function MatchCard({ match }: { match: PublicLeaderboardMatch }) {
  return (
    <article className="clip-corner border border-white/10 bg-black/30 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-display text-base font-bold uppercase tracking-wide text-white">
            {formatMatchLabel(match.matchNumber, match.mapName)}
          </p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            <MapPin className="h-3 w-3" aria-hidden="true" /> {match.mapName}
          </p>
        </div>
        <div className="flex items-center gap-3 text-right">
          <div>
            <div className="font-booyah text-lg leading-none text-trophy-400">{match.totalKills}</div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">match kills</div>
          </div>
          <div className="rounded border border-emerald-400/20 bg-emerald-400/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-emerald-300">
            Published
          </div>
        </div>
      </div>

      {match.winner ? (
        <div className="mt-3 flex items-center gap-2 rounded border border-trophy-400/20 bg-trophy-400/[0.07] px-2.5 py-2">
          <Trophy className="h-4 w-4 shrink-0 text-trophy-400" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-trophy-400">Match winner</p>
            <p className="truncate font-display text-sm font-bold uppercase text-white">{match.winner.entryName}</p>
          </div>
          <div className="text-right">
            <span className="font-booyah text-xl text-white">{match.winner.points}</span>
            <span className="ml-1 text-[9px] text-zinc-500">pts</span>
          </div>
        </div>
      ) : null}

      <details className="group mt-2.5 border-t border-white/10 pt-2">
        <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-400 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400">
          <span>View {match.results.length} result {match.results.length === 1 ? 'row' : 'rows'}</span>
          <span className="font-mono text-zinc-600 group-open:hidden">＋</span>
          <span className="hidden font-mono text-zinc-600 group-open:inline">−</span>
        </summary>
        <div className="mt-1 overflow-x-auto">
          <table className="w-full min-w-[26rem] border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-b border-white/10 text-[9px] uppercase tracking-wider text-zinc-500">
                <th className="py-1.5 pr-2 font-bold">#</th>
                <th className="py-1.5 pr-2 font-bold">Entry</th>
                <th className="py-1.5 text-right font-bold">Kills</th>
                <th className="py-1.5 text-right font-bold">Pts</th>
              </tr>
            </thead>
            <tbody>
              {match.results.map((result) => (
                <tr key={result.entryId} className="border-b border-white/5 last:border-0">
                  <td className="py-1.5 pr-2 font-mono text-zinc-500">{result.placement}</td>
                  <td className="max-w-[11rem] truncate py-1.5 pr-2 text-zinc-200">{result.entryName}</td>
                  <td className="py-1.5 pr-2 text-right font-mono text-zinc-300">{result.totalKills}</td>
                  <td className="py-1.5 text-right font-mono font-bold text-trophy-400">{result.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </article>
  );
}

function EmptyState({
  title,
  message,
  icon: Icon,
}: {
  title: string;
  message: string;
  icon: typeof Trophy;
}) {
  return (
    <div className="clip-corner border border-white/10 bg-white/[0.02] px-5 py-10 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-trophy-400/20 bg-trophy-400/[0.07] text-trophy-400">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-3 font-booyah text-lg uppercase tracking-wide text-white">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-500">{message}</p>
    </div>
  );
}

export function LeaderboardView({
  snapshot,
  mode,
  onModeChange,
  previousRanks,
  flashingEntryIds,
  updatedAt,
  variant = 'full',
}: LeaderboardViewProps) {
  const [tab, setTab] = useState<ViewTab>('standings');
  const data = snapshot.modes[mode];
  const standings = data?.standings ?? [];
  const maxPoints = standings.length ? standings[0].totalPoints : 0;
  const preview = variant === 'preview';
  const updatedLabel = formatUpdated(updatedAt);

  const tabs = useMemo(
    () =>
      [
        { id: 'standings' as const, label: 'Standings', icon: Trophy },
        { id: 'fraggers' as const, label: 'Top Fraggers', icon: Flame },
        { id: 'matches' as const, label: 'Matches', icon: Swords },
      ],
    []
  );

  return (
    <section aria-label={`${MODE_LABEL[mode]} leaderboard`} className="space-y-3">
      <ModeSwitcher
        snapshot={snapshot}
        mode={mode}
        onModeChange={onModeChange}
        locked={preview || !onModeChange}
      />

      {preview ? (
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-volt-300">
            <Radio className="h-3 w-3" aria-hidden="true" /> Live preview
          </span>
          <span className="text-[9px] font-mono uppercase tracking-wider text-zinc-600">Published only · unsaved edits previewed</span>
        </div>
      ) : (
        <div role="tablist" aria-label="Leaderboard views" className="grid grid-cols-3 gap-1.5">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`leaderboard-panel-${item.id}`}
                id={`leaderboard-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded border px-2 text-[10px] font-bold uppercase tracking-wider transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 sm:text-[11px] ${
                  active
                    ? 'border-volt-400/40 bg-volt-500/15 text-white'
                    : 'border-white/10 bg-black/25 text-zinc-400 hover:border-white/20 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {data?.hasPublishedMatches ? (
        <>
          <Podium standings={standings} tab={tab} />

          {preview || tab === 'standings' ? (
            <div
              id="leaderboard-panel-standings"
              role={preview ? undefined : 'tabpanel'}
              aria-labelledby={preview ? undefined : 'leaderboard-tab-standings'}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-booyah text-lg uppercase tracking-[0.1em] text-white">
                  <span className="h-4 w-1 shrink-0 -skew-x-12 bg-volt-500 shadow-[0_0_10px_rgba(225,29,56,0.75)]" aria-hidden="true" />
                  Overall standings
                </h3>
                <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-zinc-500">
                  <Target className="h-3 w-3" aria-hidden="true" />
                  {data.publishedMatchCount} {data.publishedMatchCount === 1 ? 'match' : 'matches'}
                </span>
              </div>
              <ol className="space-y-1.5">
                {standings.map((standing) => (
                  <StandingRow
                    key={standing.entryId}
                    standing={standing}
                    maxPoints={maxPoints}
                    previousRank={previousRanks?.[mode]?.[standing.entryId]}
                    flashing={Boolean(flashingEntryIds?.[mode]?.includes(standing.entryId))}
                  />
                ))}
              </ol>
              {!preview && (
                <p className="mt-2 text-right text-[9px] font-mono uppercase tracking-wider text-zinc-600">
                  {updatedLabel ? `Updated ${updatedLabel} · Asia/Dhaka` : 'Waiting for the first update'}
                </p>
              )}
            </div>
          ) : null}

          {!preview && tab === 'fraggers' ? (
            <div
              id="leaderboard-panel-fraggers"
              role="tabpanel"
              aria-labelledby="leaderboard-tab-fraggers"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-booyah text-lg uppercase tracking-[0.1em] text-white">
                  <span className="h-4 w-1 shrink-0 -skew-x-12 bg-volt-500 shadow-[0_0_10px_rgba(225,29,56,0.75)]" aria-hidden="true" />
                  Top fraggers
                </h3>
                <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-zinc-500">
                  <Flame className="h-3 w-3" aria-hidden="true" /> Individual kills
                </span>
              </div>
              {data.topFraggers.length ? (
                <ol className="space-y-1.5">
                  {data.topFraggers.map((fragger) => (
                    <FraggerRow key={`${fragger.entryId}:${fragger.playerName}`} fragger={fragger} />
                  ))}
                </ol>
              ) : (
                <EmptyState
                  icon={Flame}
                  title="No fraggers yet"
                  message="Player kill totals appear after the first published match."
                />
              )}
            </div>
          ) : null}

          {!preview && tab === 'matches' ? (
            <div
              id="leaderboard-panel-matches"
              role="tabpanel"
              aria-labelledby="leaderboard-tab-matches"
              className="space-y-2"
            >
              {data.matches.map((match) => (
                <MatchCard key={match.matchId} match={match} />
              ))}
              <p className="pt-1 text-right text-[9px] font-mono uppercase tracking-wider text-zinc-600">
                Draft matches are never shown publicly.
              </p>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={Sparkles}
          title="Standings coming soon"
          message={`${MODE_LABEL[mode]} results will appear here as soon as the organizer publishes the first match.`}
        />
      )}

      <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5 text-[9px] font-mono uppercase tracking-wider text-zinc-600">
        <span className="inline-flex items-center gap-1">
          <Users className="h-3 w-3" aria-hidden="true" /> {snapshot.tournamentName}
        </span>
        {!preview && (
          <span className="inline-flex items-center gap-1">
            <Radio className="h-3 w-3 text-emerald-400" aria-hidden="true" /> Live sync · 8s
          </span>
        )}
      </div>
    </section>
  );
}