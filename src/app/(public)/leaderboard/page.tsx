import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { LeaderboardLive } from '@/components/leaderboard/LeaderboardLive';
import { callAppsScript } from '@/lib/appsScript';
import { getAccountTokenFromCookies } from '@/lib/account/server';
import { getPublicConfigResponse } from '@/lib/publicConfig';
import { getPublicLeaderboardCached } from '@/lib/leaderboardServer';
import { isLeaderboardRealtimeConfigured } from '@/lib/leaderboardRealtimeServer';
import type { Locale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
const signInUrl = '/signin?message=signin-required&next=%2Fleaderboard';

export const metadata: Metadata = {
  title: 'Live Leaderboard',
  description:
    'Live Solo, Duo, and Squad standings, top fraggers, and match results for the Baliadangi BOOYAH Cup.',
};

export default async function LeaderboardPage() {
  const sessionToken = await getAccountTokenFromCookies();
  if (!sessionToken) redirect(signInUrl);

  const [sessionResult, configResponse, leaderboardResult] = await Promise.all([
    callAppsScript<{ session: { userId: string } | null }>(
      'account.getSession',
      {},
      { sessionToken },
    ),
    getPublicConfigResponse(),
    getPublicLeaderboardCached(),
  ]);
  if (!sessionResult.ok) {
    throw new Error(sessionResult.error || 'Unable to verify the account session.');
  }
  if (!sessionResult.data?.session?.userId) redirect(signInUrl);

  const locale: Locale = (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
  const config = configResponse.ok ? configResponse.data : undefined;

  return (
    <div className="min-h-[80vh] flex-1 bg-arena-950">
      <Navbar
        tournamentName={config?.tournamentName || 'Baliadangi BOOYAH Cup R1'}
        eventLogoUrl={config?.eventLogoUrl}
        locale={locale}
      />
      <main>
        <LeaderboardLive
          initialSnapshot={leaderboardResult.ok ? leaderboardResult.data ?? null : null}
          realtimeEnabled={isLeaderboardRealtimeConfigured()}
          initialError={
            leaderboardResult.ok
              ? null
              : leaderboardResult.error || 'The live leaderboard feed is temporarily unavailable.'
          }
        />
      </main>
    </div>
  );
}
