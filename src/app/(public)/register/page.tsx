import Link from 'next/link';
import { cookies } from 'next/headers';
import { ArrowLeft } from 'lucide-react';
import { isBackendConfigured } from '@/lib/appsScript';
import { getPublicConfigResponse } from '@/lib/publicConfig';
import { normalizeTournamentName } from '@/lib/types';
import { Navbar } from '@/components/Navbar';
import { PaymentGuidelineVideo } from '@/components/PaymentGuidelineVideo';
import { RegistrationForm } from '@/components/RegistrationForm';
import { StatusLookup } from '@/components/StatusLookup';
import { translate, type Locale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  const locale: Locale = (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
  const configured = isBackendConfigured();
  const res = configured ? await getPublicConfigResponse() : null;

  return (
    <>
      <Navbar
        tournamentName={normalizeTournamentName(res?.data?.tournamentName)}
        eventLogoUrl={res?.data?.eventLogoUrl}
        locale={locale}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 sm:py-12 space-y-10">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-volt-400 mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {translate(locale, 'Back to Tournament Overview')}
          </Link>
          <h1 className="font-display text-3xl sm:text-5xl uppercase font-bold text-white">
            {translate(locale, 'Registration & Team Lookup')}
          </h1>
        </div>

        {!configured || !res?.ok || !res.data ? (
          <div role="status" className="space-y-2 rounded-lg border border-amber-700/50 bg-arena-900 p-6 text-left text-sm leading-relaxed text-zinc-300">
            <h2 className="font-display text-xl font-bold uppercase text-white">{translate(locale, 'Registration Temporarily Unavailable')}</h2>
            <p>{translate(locale, 'Tournament details could not be loaded, so new registrations are paused. If you have already registered, use the team code and registered phone number below to check your payment status or room details.')}</p>
          </div>
        ) : res.data.registrationStatus !== 'OPEN' ? (
          <div role="status" className="space-y-2 rounded-lg border border-zinc-700 bg-arena-900 p-6 text-left text-sm leading-relaxed text-zinc-300">
            <h2 className="font-display text-xl font-bold uppercase text-white">
              {translate(locale, res.data.registrationStatus === 'SETUP' ? 'Tournament Setup in Progress' : 'Registration Closed')}
            </h2>
            <p>{translate(locale, res.data.registrationStatus === 'SETUP'
              ? 'The organizer is preparing this tournament. New registrations are not available yet. If you have already registered, use the team code and registered phone number below to check your status.'
              : 'This tournament is no longer accepting new teams. If you have already registered, use the team code and registered phone number below to check your status.')}</p>
          </div>
        ) : (
          <>
            <PaymentGuidelineVideo />
            <RegistrationForm config={res.data} />
          </>
        )}

        <StatusLookup />
      </main>
    </>
  );
}
