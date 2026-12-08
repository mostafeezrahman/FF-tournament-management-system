import { cookies } from 'next/headers';
import { Navbar } from '@/components/Navbar';
import { NewsFeed } from '@/components/NewsFeed';
import { getPublicConfigResponse } from '@/lib/publicConfig';
import type { NewsPost } from '@/lib/types';
import type { Locale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function NewsPage() {
  const locale: Locale = (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
  const response = await getPublicConfigResponse();
  const config = response.ok ? response.data : undefined;
  return (
    <div className="min-h-[80vh] flex-1">
      <Navbar tournamentName={config?.tournamentName || 'Baliadangi BOOYAH Community'} eventLogoUrl={config?.eventLogoUrl} locale={locale} />
      <main className="mx-auto w-full max-w-7xl px-3 pb-14 pt-8 sm:px-6 lg:px-10">
        <NewsFeed posts={(config?.newsPosts || []) as NewsPost[]} matchDate={config?.tournamentStartIso || ''} locale={locale} tickerText={config?.newsTickerText || ''} tickerTextBn={config?.newsTickerTextBn || ''} managerTools={false} />
      </main>
    </div>
  );
}
