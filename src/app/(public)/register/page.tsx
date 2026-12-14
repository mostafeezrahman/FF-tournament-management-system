import { cookies } from 'next/headers';
import Link from 'next/link';
import { callAppsScript } from '@/lib/appsScript';
import { isBackendConfigured } from '@/lib/appsScript';
import { getAccountTokenFromCookies } from '@/lib/account/server';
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
  const accountToken = await getAccountTokenFromCookies();
  const [res, accountSession] = await Promise.all([
    configured ? getPublicConfigResponse() : Promise.resolve(null),
    configured && accountToken
      ? callAppsScript<{ session: unknown | null }>('account.getSession', {}, { sessionToken: accountToken })
      : Promise.resolve(null),
  ]);
  const signedIn = Boolean(accountSession?.ok && accountSession.data?.session);
  const accountCheckFailed = Boolean(accountToken && accountSession && !accountSession.ok);

  return (
    <>
      <Navbar
        tournamentName={normalizeTournamentName(res?.data?.tournamentName)}
        eventLogoUrl={res?.data?.eventLogoUrl}
        locale={locale}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 sm:py-12 space-y-10">
        <div>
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
            {accountCheckFailed ? (
              <div role="alert" className="space-y-3 rounded-lg border border-rose-700/50 bg-arena-900 p-6 text-left text-sm leading-relaxed text-zinc-300">
                <h2 className="font-display text-xl font-bold uppercase text-white">
                  {translate(locale, 'Unable to verify your account')}
                </h2>
                <p>{translate(locale, 'Please try again shortly, or sign in again to continue.')}</p>
                <Link href="/signin?next=%2Fregister" className="inline-flex rounded border border-volt-400 bg-volt-500/15 px-4 py-2 font-semibold text-white hover:bg-volt-500/25">
                  {translate(locale, 'Sign in')}
                </Link>
              </div>
            ) : signedIn ? (
              <RegistrationForm config={res.data} />
            ) : (
              <div role="status" className="space-y-3 rounded-lg border border-amber-700/50 bg-arena-900 p-6 text-left text-sm leading-relaxed text-zinc-300">
                <h2 className="font-display text-xl font-bold uppercase text-white">
                  {translate(locale, 'Sign in required')}
                </h2>
                <p>{translate(locale, 'Sign in or create an account before registering.')}</p>
                <div className="flex flex-wrap gap-3">
                  <Link href="/signin?next=%2Fregister" className="rounded border border-volt-400 bg-volt-500/15 px-4 py-2 font-semibold text-white hover:bg-volt-500/25">
                    {translate(locale, 'Sign in')}
                  </Link>
                  <Link href="/signup?next=%2Fregister" className="rounded border border-slate-600 px-4 py-2 font-semibold text-zinc-200 hover:border-slate-400">
                    {translate(locale, 'Sign up')}
                  </Link>
                </div>
              </div>
            )}
          </>
        )}

        <StatusLookup />
      </main>
    </>
  );
}
