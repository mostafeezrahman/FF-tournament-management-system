'use client';

import { useEffect, useState } from 'react';
import { translate, type Locale } from '@/lib/i18n';

interface CountdownTimerProps {
  targetIso: string;
  variant?: 'default' | 'crimson' | 'timeline';
  paused?: boolean;
  locale?: Locale;
}

export function CountdownTimer({ targetIso, variant = 'default', paused = false, locale = 'en' }: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    expired: boolean;
  } | null>(null);

  useEffect(() => {
    if (paused) return;

    const targetMs = Date.parse(targetIso);
    if (isNaN(targetMs)) {
      const invalidUpdate = setTimeout(() => setTimeLeft(null), 0);
      return () => clearTimeout(invalidUpdate);
    }

    const update = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: true });
        return;
      }
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
        expired: false,
      });
    };

    const initialUpdate = setTimeout(update, 0);
    const timer = setInterval(update, 1000);
    return () => {
      clearTimeout(initialUpdate);
      clearInterval(timer);
    };
  }, [targetIso, paused]);

  if (!paused && isNaN(Date.parse(targetIso))) {
    return <p className="text-sm text-slate-400">{translate(locale, 'Match schedule TBA')}</p>;
  }

  if (!paused && timeLeft?.expired) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-trophy-500/15 border border-trophy-400/40 text-trophy-400 font-display uppercase tracking-widest text-sm">
        <span className="h-2 w-2 rounded-full bg-trophy-400 animate-pulse" />
        {translate(locale, 'Match Window Live / Started')}
      </div>
    );
  }

  const units = [
    { label: translate(locale, 'DAYS'), value: paused ? 0 : timeLeft?.days },
    { label: translate(locale, 'HRS'), value: paused ? 0 : timeLeft?.hours },
    { label: translate(locale, 'MIN'), value: paused ? 0 : timeLeft?.minutes },
    { label: translate(locale, 'SEC'), value: paused ? 0 : timeLeft?.seconds },
  ];

  return (
    <div
      aria-label="Tournament Countdown"
      className={
        variant === 'timeline'
          ? 'grid w-full grid-cols-4 gap-1.5 sm:gap-2'
          : 'grid grid-cols-4 gap-2 max-w-xs'
      }
    >
      {units.map((u) => (
        <div
          key={u.label}
          className={
            variant === 'timeline'
              ? 'relative overflow-hidden border border-amber-300/30 bg-[linear-gradient(180deg,rgba(251,191,36,0.09),rgba(0,0,0,0.66))] px-1.5 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] sm:px-2.5 sm:py-2.5'
              : variant === 'crimson'
                ? 'bg-black/75 border border-red-500/35 rounded px-2 py-1.5 text-center'
                : 'bg-arena-950/90 border border-red-500/25 rounded px-2.5 py-2 text-center'
          }
        >
          <div
            className={
              variant === 'timeline'
                ? 'font-display text-2xl font-bold tabular-nums text-white drop-shadow-[0_0_14px_rgba(251,191,36,0.28)] sm:text-3xl'
                : 'font-display text-xl sm:text-2xl font-bold text-white tabular-nums'
            }
          >
            {u.value === undefined ? '--' : String(u.value).padStart(2, '0')}
          </div>
          <div
            className={`font-semibold tracking-widest ${
              variant === 'timeline'
                ? 'mt-0.5 font-mono text-[8px] text-trophy-400 sm:text-[9px]'
                : variant === 'crimson'
                  ? 'text-[10px] text-[#ff3b4e]'
                  : 'text-[10px] text-volt-400'
            }`}
          >
            {u.label}
          </div>
        </div>
      ))}
    </div>
  );
}
