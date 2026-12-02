'use client';

import { useEffect, useState } from 'react';

interface CountdownTimerProps {
  targetIso: string;
  variant?: 'default' | 'crimson';
}

export function CountdownTimer({ targetIso, variant = 'default' }: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number; expired: boolean } | null>(() => {
    const targetMs = Date.parse(targetIso);
    if (isNaN(targetMs)) return null;

    const diff = targetMs - Date.now();
    if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };

    return {
      days: Math.floor(diff / (1000 * 60 * 60 * 24)),
      hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((diff / (1000 * 60)) % 60),
      seconds: Math.floor((diff / 1000) % 60),
      expired: false,
    };
  });

  useEffect(() => {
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
  }, [targetIso]);

  if (!timeLeft) {
    return <p className="text-sm text-slate-400">Match schedule TBA</p>;
  }

  if (timeLeft.expired) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-trophy-500/15 border border-trophy-400/40 text-trophy-400 font-display uppercase tracking-widest text-sm">
        <span className="h-2 w-2 rounded-full bg-trophy-400 animate-pulse" />
        Match Window Live / Started
      </div>
    );
  }

  const units = [
    { label: 'DAYS', value: timeLeft.days },
    { label: 'HRS', value: timeLeft.hours },
    { label: 'MIN', value: timeLeft.minutes },
    { label: 'SEC', value: timeLeft.seconds },
  ];

  return (
    <div aria-label="Tournament Countdown" className="grid grid-cols-4 gap-2 max-w-xs">
      {units.map((u) => (
        <div
          key={u.label}
          className={
            variant === 'crimson'
              ? 'bg-black/75 border border-red-500/35 rounded px-2 py-1.5 text-center'
              : 'bg-arena-950/90 border border-red-500/25 rounded px-2.5 py-2 text-center'
          }
        >
          <div className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums">
            {String(u.value).padStart(2, '0')}
          </div>
          <div
            className={`text-[10px] font-semibold tracking-widest ${
              variant === 'crimson' ? 'text-[#ff3b4e]' : 'text-volt-400'
            }`}
          >
            {u.label}
          </div>
        </div>
      ))}
    </div>
  );
}
