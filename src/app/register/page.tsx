import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { callAppsScript, isBackendConfigured } from '@/lib/appsScript';
import { PublicTournamentConfig } from '@/lib/types';
import { normalizeTournamentName } from '@/lib/types';
import { Navbar } from '@/components/Navbar';
import { RegistrationForm } from '@/components/RegistrationForm';
import { StatusLookup } from '@/components/StatusLookup';

export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  const configured = isBackendConfigured();
  const res = configured ? await callAppsScript<PublicTournamentConfig>('public.getConfig') : null;

  return (
    <>
      <Navbar
        tournamentName={normalizeTournamentName(res?.data?.tournamentName)}
        eventLogoUrl={res?.data?.eventLogoUrl}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 sm:py-12 space-y-10">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-volt-400 mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Tournament Overview
          </Link>
          <h1 className="font-display text-3xl sm:text-5xl uppercase font-bold text-white">
            Registration & Team Lookup
          </h1>
        </div>

        {!configured || !res?.ok || !res.data ? (
          <div className="bg-arena-900 border border-zinc-800 rounded-lg p-6 text-sm text-zinc-300">
            Registration backend is currently unavailable or in setup mode.
          </div>
        ) : (
          <RegistrationForm config={res.data} />
        )}

        <StatusLookup />
      </main>
    </>
  );
}
