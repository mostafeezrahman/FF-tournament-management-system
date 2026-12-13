'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Radio, RefreshCw, Signal, Trophy, WifiOff } from 'lucide-react';
import type { GameMode } from '@/lib/types';
import {
  LEADERBOARD_MODES,
  type PublicLeaderboardSnapshot,
} from '@/lib/leaderboardTypes';
import { LEADERBOARD_REALTIME_CHANNEL, LEADERBOARD_REALTIME_EVENT } from '@/lib/leaderboardRealtime';
import { LeaderboardView } from './LeaderboardView';

type LeaderboardLiveProps = {
  initialSnapshot: PublicLeaderboardSnapshot | null;
  initialError: string | null;
  realtimeEnabled: boolean;
};

const POLL_INTERVAL_MS = 8_000;

const EMBERS = [
  { left: '6%', delay: '0s', duration: '7.5s', drift: '18px' },
  { left: '16%', delay: '1.2s', duration: '9s', drift: '-14px' },
  { left: '27%', delay: '2.6s', duration: '8s', drift: '22px' },
  { left: '38%', delay: '0.7s', duration: '10s', drift: '-20px' },
  { left: '51%', delay: '3.4s', duration: '7s', drift: '12px' },
  { left: '63%', delay: '1.8s', duration: '9.5s', drift: '-16px' },
  { left: '74%', delay: '0.3s', duration: '8.5s', drift: '24px' },
  { left: '84%', delay: '2.1s', duration: '7.8s', drift: '-12px' },
  { left: '93%', delay: '3.9s', duration: '9.2s', drift: '15px' },
];

function firstAvailableMode(snapshot: PublicLeaderboardSnapshot | null): GameMode {
  if (!snapshot) return 'SOLO';
  return LEADERBOARD_MODES.find((mode) => snapshot.modes[mode].hasPublishedMatches) ?? 'SOLO';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isPublicLeaderboardSnapshot(value: unknown): value is PublicLeaderboardSnapshot {
  if (
    !isRecord(value) ||
    typeof value.tournamentName !== 'string' ||
    typeof value.organizerName !== 'string' ||
    typeof value.generatedAt !== 'string'
  ) {
    return false;
  }
  const modes = value.modes;
  if (!isRecord(modes)) return false;

  return LEADERBOARD_MODES.every((mode) => {
    const modeData = modes[mode];
    return (
      isRecord(modeData) &&
      modeData.mode === mode &&
      typeof modeData.hasPublishedMatches === 'boolean' &&
      typeof modeData.publishedMatchCount === 'number' &&
      Array.isArray(modeData.standings) &&
      Array.isArray(modeData.topFraggers) &&
      Array.isArray(modeData.matches) &&
      isRecord(modeData.scoring) &&
      typeof modeData.lastUpdated === 'string'
    );
  });
}

function formatClock(value?: string | null): string | null {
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

export function LeaderboardLive({
  initialSnapshot,
  initialError,
  realtimeEnabled,
}: LeaderboardLiveProps) {
  const [snapshot, setSnapshot] = useState<PublicLeaderboardSnapshot | null>(initialSnapshot);
  const [preferredMode, setPreferredMode] = useState<GameMode>(() => firstAvailableMode(initialSnapshot));
  const [error, setError] = useState<string | null>(initialError);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(initialSnapshot?.generatedAt ?? null);
  const [previousRanks, setPreviousRanks] = useState<
    Partial<Record<GameMode, Record<string, number>>>
  >({});
  const [flashingEntryIds, setFlashingEntryIds] = useState<
    Partial<Record<GameMode, readonly string[]>>
  >({});
  const previousSnapshot = useRef<PublicLeaderboardSnapshot | null>(initialSnapshot);

  // If the chosen mode has no published matches (for example after the first
  // snapshot arrives), fall back to the first mode that does without writing
  // state from an effect.
  const mode: GameMode =
    snapshot && !snapshot.modes[preferredMode].hasPublishedMatches
      ? firstAvailableMode(snapshot)
      : preferredMode;

  const applySnapshot = useCallback((next: PublicLeaderboardSnapshot) => {
    const previous = previousSnapshot.current;

    if (previous) {
      const ranks: Partial<Record<GameMode, Record<string, number>>> = {};
      const flashing: Partial<Record<GameMode, string[]>> = {};

      LEADERBOARD_MODES.forEach((item) => {
        const oldRows = new Map(
          previous.modes[item].standings.map((standing) => [standing.entryId, standing] as const)
        );
        const modeRanks: Record<string, number> = {};
        const changed: string[] = [];

        next.modes[item].standings.forEach((standing) => {
          const old = oldRows.get(standing.entryId);
          if (!old) return;
          modeRanks[standing.entryId] = old.rank;
          if (old.totalPoints !== standing.totalPoints || old.rank !== standing.rank) {
            changed.push(standing.entryId);
          }
        });

        ranks[item] = modeRanks;
        if (changed.length) flashing[item] = changed;
      });

      setPreviousRanks(ranks);
      setFlashingEntryIds(flashing);
    }

    previousSnapshot.current = next;
    setSnapshot(next);
  }, []);

  const fetchLeaderboard = useCallback(async (fresh = false) => {
    setRefreshing(true);
    try {
      const endpoint = fresh ? '/api/public/leaderboard?fresh=1' : '/api/public/leaderboard';
      const response = await fetch(endpoint, { cache: 'no-store' });
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok || !isRecord(payload) || payload.ok !== true || !isRecord(payload.data)) {
        const message =
          isRecord(payload) && typeof payload.error === 'string'
            ? payload.error
            : 'The live leaderboard feed is temporarily unavailable.';
        throw new Error(message);
      }

      applySnapshot(payload.data as unknown as PublicLeaderboardSnapshot);
      setUpdatedAt(new Date().toISOString());
      setError(null);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : 'The live leaderboard feed is temporarily unavailable.'
      );
    } finally {
      setRefreshing(false);
    }
  }, [applySnapshot]);

  useEffect(() => {
    const initialFetch = !initialSnapshot
      ? window.setTimeout(() => void fetchLeaderboard(), 0)
      : null;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchLeaderboard();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void fetchLeaderboard(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      if (initialFetch !== null) window.clearTimeout(initialFetch);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchLeaderboard, initialSnapshot]);

  useEffect(() => {
    if (!realtimeEnabled) return;

    let active = true;
    let closeConnection: (() => void) | null = null;

    void import('ably')
      .then(({ Realtime }) => {
        if (!active) return;

        const client = new Realtime({ authUrl: '/api/realtime/leaderboard-token' });
        const channel = client.channels.get(LEADERBOARD_REALTIME_CHANNEL);
        const handleUpdate = (message: { data?: unknown }) => {
          if (isPublicLeaderboardSnapshot(message.data)) {
            applySnapshot(message.data);
            setUpdatedAt(message.data.generatedAt);
            setError(null);
          } else {
            void fetchLeaderboard(true);
          }
        };

        void channel.subscribe(LEADERBOARD_REALTIME_EVENT, handleUpdate).catch((error: unknown) => {
          console.error('Unable to subscribe to Ably leaderboard updates; polling remains active.', error);
        });
        closeConnection = () => {
          channel.unsubscribe(LEADERBOARD_REALTIME_EVENT, handleUpdate);
          void channel.detach();
          client.close();
        };
      })
      .catch((error: unknown) => {
        if (active) {
          console.error('Unable to load Ably; polling remains active.', error);
        }
      });

    return () => {
      active = false;
      closeConnection?.();
    };
  }, [applySnapshot, fetchLeaderboard, realtimeEnabled]);

  useEffect(() => {
    if (Object.keys(flashingEntryIds).length === 0) return;
    const timer = window.setTimeout(() => setFlashingEntryIds({}), 1_600);
    return () => window.clearTimeout(timer);
  }, [flashingEntryIds]);

  const modeData = snapshot?.modes[mode];
  const updatedLabel = formatClock(updatedAt);
  const liveLabel = error ? 'Reconnecting' : 'Live';
  const tournamentName = snapshot?.tournamentName || 'Baliadangi BOOYAH Cup R1';

  return (
    <div className="relative">
      <section className="relative overflow-hidden border-b border-red-500/20">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(225,29,56,0.25),transparent_38%),radial-gradient(circle_at_82%_12%,rgba(251,191,36,0.13),transparent_36%),linear-gradient(180deg,#0d070a_0%,#050507_95%)]"
          aria-hidden="true"
        />
        <div className="broadcast-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.045] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,#ffffff_3px)]"
          aria-hidden="true"
        />
        {EMBERS.map((ember) => (
          <span
            key={ember.left}
            className="animate-hero-ember pointer-events-none absolute bottom-0 h-1 w-1 rounded-full bg-trophy-400/80 shadow-[0_0_8px_rgba(251,191,36,0.8)]"
            style={
              {
                left: ember.left,
                animationDelay: ember.delay,
                '--ember-duration': ember.duration,
                '--ember-drift': ember.drift,
              } as CSSProperties
            }
            aria-hidden="true"
          />
        ))}

        <div className="relative mx-auto w-full max-w-6xl px-3 pb-7 pt-10 sm:px-6 sm:pb-9 sm:pt-14 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              {liveLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/35 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
              <Radio className="h-3 w-3 text-volt-400" aria-hidden="true" />
              Tournament results
            </span>
            {updatedLabel && (
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                Updated {updatedLabel} · Asia/Dhaka
              </span>
            )}
          </div>

          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-mono font-bold uppercase tracking-[0.24em] text-volt-300 sm:text-xs">
                {tournamentName}
              </p>
              <h1 className="mt-2 font-booyah text-4xl uppercase leading-[0.95] text-white drop-shadow-[0_0_20px_rgba(225,29,56,0.4)] sm:text-5xl">
                Leaderboard<span className="text-volt-400">.</span>
              </h1>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
                Standings, fraggers, and match results update automatically after every published
                {modeData ? ` ${modeData.mode}` : ''} battle. Draft matches never appear here.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {refreshing && (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Syncing
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider ${
                  error
                    ? 'border-amber-400/25 bg-amber-400/10 text-amber-200'
                    : 'border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300'
                }`}
              >
                {error ? (
                  <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Signal className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {error ? 'Cached view' : 'Live feed'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <main className="relative mx-auto w-full max-w-6xl px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
        {error && (
          <div
            role="status"
            className="mb-4 flex flex-col gap-2 rounded-lg border border-amber-400/25 bg-amber-400/[0.07] px-3 py-2.5 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="inline-flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              {snapshot
                ? 'Showing the last synced board while we reconnect to the live feed.'
                : error}
            </span>
            <button
              type="button"
              onClick={() => void fetchLeaderboard()}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded border border-amber-300/30 px-3 font-bold uppercase tracking-wider text-amber-100 transition-colors hover:bg-amber-300/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              Retry now
            </button>
          </div>
        )}

        <div className="clip-corner relative border border-red-500/25 bg-black/45 p-3 shadow-[0_0_60px_rgba(225,29,56,0.08)] sm:p-5">
          <span
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-volt-400/70 to-transparent"
            aria-hidden="true"
          />
          {snapshot ? (
            <LeaderboardView
              snapshot={snapshot}
              mode={mode}
              onModeChange={setPreferredMode}
              previousRanks={previousRanks}
              flashingEntryIds={flashingEntryIds}
              updatedAt={updatedAt}
            />
          ) : (
            <div className="space-y-3 py-4" aria-label="Loading leaderboard">
              <div className="grid grid-cols-3 gap-2">
                <div className="h-11 animate-pulse rounded bg-white/5" />
                <div className="h-11 animate-pulse rounded bg-white/5" />
                <div className="h-11 animate-pulse rounded bg-white/5" />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="h-40 animate-pulse rounded bg-white/5" />
                <div className="h-48 animate-pulse rounded bg-white/5" />
                <div className="h-36 animate-pulse rounded bg-white/5" />
              </div>
              <div className="space-y-2">
                <div className="h-14 animate-pulse rounded bg-white/5" />
                <div className="h-14 animate-pulse rounded bg-white/5" />
                <div className="h-14 animate-pulse rounded bg-white/5" />
              </div>
              <p className="pt-2 text-center text-xs text-zinc-500">
                {refreshing ? 'Loading the latest published results…' : 'Waiting for the first published match…'}
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2 text-[10px] font-mono uppercase tracking-wider text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 text-trophy-400/70" aria-hidden="true" />
            {snapshot?.organizerName || 'Baliadangi BOOYAH Community'}
          </span>
          <span>Auto-refresh every 8 seconds · pauses when this tab is hidden</span>
        </div>
      </main>
    </div>
  );
}
