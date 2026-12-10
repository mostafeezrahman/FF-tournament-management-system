import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { BattleTimeline } from '@/components/BattleTimeline';
import { Navbar } from '@/components/Navbar';
import { getPublicConfigResponse } from '@/lib/publicConfig';
import type { Locale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Battle Timeline — Baliadangi BOOYAH Cup R1',
  description:
    'Follow every battle window for the Baliadangi BOOYAH Cup R1, from first drop to final Booyah.',
};

export default async function TimelinePage() {
  const locale: Locale = (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
  const response = await getPublicConfigResponse();
  const config = response.ok ? response.data : undefined;

  return (
    <div className="min-h-[80vh] flex-1">
      <Navbar
        tournamentName={config?.tournamentName || 'Baliadangi BOOYAH Community'}
        eventLogoUrl={config?.eventLogoUrl}
        locale={locale}
      />
      <main>
        <BattleTimeline
          events={config?.timelineEvents || []}
          tournamentStartIso={config?.tournamentStartIso || ''}
          serverNow={new Date().toISOString()}
          headingLevel="h1"
        />
      </main>
    </div>
  );
}
