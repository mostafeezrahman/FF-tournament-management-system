import Link from 'next/link';
import { Flame, ShieldCheck } from 'lucide-react';

interface NavbarProps {
  tournamentName?: string;
  eventLogoUrl?: string;
}

export function Navbar({ tournamentName, eventLogoUrl }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-teal-500/20 bg-arena-950/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-3 min-w-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 rounded">
          {eventLogoUrl ? (
            <img
              src={eventLogoUrl}
              alt={`${tournamentName || 'Tournament'} logo`}
              className="h-9 w-9 object-contain rounded border border-teal-500/30 bg-arena-900 p-1"
            />
          ) : (
            <div className="h-9 w-9 rounded bg-gradient-to-br from-volt-400 to-volt-600 flex items-center justify-center text-arena-950 shadow-lg shadow-volt-500/20">
              <Flame className="w-5 h-5 stroke-[2.5]" />
            </div>
          )}
          <span className="font-display uppercase tracking-wider text-lg sm:text-xl font-bold text-white truncate group-hover:text-volt-400 transition-colors">
            {tournamentName || 'COMMUNITY ARENA'}
          </span>
        </Link>

        <nav aria-label="Primary Navigation" className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/register"
            className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-slate-300 hover:text-volt-400 px-2.5 py-2 transition-colors"
          >
            Register & Status
          </Link>
          <Link
            href="/manager/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-trophy-400 border border-slate-700/80 hover:border-trophy-400/50 rounded px-2.5 py-1.5 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Control Room</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
