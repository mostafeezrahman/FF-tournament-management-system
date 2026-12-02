'use client';

import { useEffect, useState } from 'react';

interface CountdownTimerProps {
  targetIso: string;
}

export function CountdownTimer({ targetIso }: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number; expired: boolean } | null>(null);

  useEffect(() => {
    const targetMs = Date.parse(targetIso);
    if (isNaN(targetMs)) {
      setTimeLeft(null);
      return;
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

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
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
          className="bg-arena-950/90 border border-teal-500/25 rounded px-2.5 py-2 text-center"
        >
          <div className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
            {String(u.value).padStart(2, '0')}
          </div>
          <div className="text-[10px] font-semibold tracking-widest text-volt-400">{u.label}</div>
        </div>
      ))}
    </div>
  );
}
