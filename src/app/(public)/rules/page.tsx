import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { RulebookView } from '@/components/RulebookView';
import { callAppsScript, getManagerTokenFromCookies, type AppsScriptResponse } from '@/lib/appsScript';
import { getPublicConfigResponse } from '@/lib/publicConfig';
import { getPublicRulebookCached } from '@/lib/rulebookServer';
import type { RulebookManagerPayload, RulebookPublishedPayload } from '@/lib/rulebookTypes';
import { normalizeTournamentName } from '@/lib/types';
import type { Locale } from '@/lib/i18n';

type RulesPageProps = {
  searchParams: Promise<{ lang?: string | string[]; preview?: string | string[] }>;
};

async function getLocale(searchParams: RulesPageProps['searchParams']): Promise<Locale> {
  const query = await searchParams;
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  if (lang === 'bn' || lang === 'en') return lang;
  return (await cookies()).get('bbc-language')?.value === 'bn' ? 'bn' : 'en';
}

async function getDraftPreview(): Promise<AppsScriptResponse<RulebookPublishedPayload>> {
  const token = await getManagerTokenFromCookies();
  if (!token) redirect('/manager/login');
  const result = await callAppsScript<RulebookManagerPayload>('manager.getRulebook', {}, { sessionToken: token });
  if (!result.ok || !result.data) {
    if (/authentication|required|session|unauthorized/i.test(result.error || '')) redirect('/manager/login');
    return { ok: false, error: result.error || 'The Rulebook draft could not be loaded.', code: result.code };
  }
  return {
    ok: true,
    data: {
      document: result.data.draft,
      version: result.data.version,
      lastPublishedAt: result.data.lastPublishedAt,
      scoring: result.data.scoring,
    },
  };
}

export async function generateMetadata({ searchParams }: RulesPageProps): Promise<Metadata> {
  const locale = await getLocale(searchParams);
  return locale === 'bn'
    ? {
        title: 'অফিশিয়াল রুলবুক | বালিয়াডাঙ্গী বুয়াহ কাপ R1',
        description: 'বালিয়াডাঙ্গী বুয়াহ কাপ R1-এর বাংলা টুর্নামেন্ট নিয়মাবলি, স্কোরিং, পেনাল্টি ও প্রতিযোগিতার তথ্য।',
      }
    : {
        title: 'Official Rulebook | Baliadangi BOOYAH Cup R1',
        description: 'Official bilingual tournament rules, scoring, penalties, and competition details for Baliadangi BOOYAH Cup R1.',
      };
}

export default async function RulesPage({ searchParams }: RulesPageProps) {
  const [locale, query] = await Promise.all([getLocale(searchParams), searchParams]);
  const previewMode = (Array.isArray(query.preview) ? query.preview[0] : query.preview) === '1';
  const [configResponse, rulebookResponse] = await Promise.all([
    getPublicConfigResponse(),
    previewMode ? getDraftPreview() : getPublicRulebookCached(),
  ]);
  const config = configResponse.ok ? configResponse.data : undefined;
  const payload = rulebookResponse.ok ? rulebookResponse.data ?? null : null;

  return (
    <>
      <Navbar
        tournamentName={normalizeTournamentName(config?.tournamentName)}
        eventLogoUrl={config?.eventLogoUrl}
        locale={locale}
      />
      <main className="min-w-0 flex-1 bg-arena-950">
        <RulebookView
          payload={payload}
          locale={locale}
          error={rulebookResponse.ok ? undefined : rulebookResponse.error || 'Rulebook is temporarily unavailable.'}
          preview={previewMode}
        />
      </main>
    </>
  );
}
