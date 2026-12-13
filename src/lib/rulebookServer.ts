import { revalidateTag, unstable_cache } from 'next/cache';
import { callAppsScript, type AppsScriptResponse } from '@/lib/appsScript';
import type { RulebookPublishedPayload } from '@/lib/rulebookTypes';

class RulebookFetchError extends Error {
  constructor(readonly response: AppsScriptResponse<RulebookPublishedPayload>) {
    super(response.error || 'Unable to load the published Rulebook.');
    this.name = 'RulebookFetchError';
  }
}

const getCachedPublishedRulebook = unstable_cache(
  async (): Promise<AppsScriptResponse<RulebookPublishedPayload>> => {
    const result = await callAppsScript<RulebookPublishedPayload>('public.getRulebook');
    if (!result.ok || !result.data) throw new RulebookFetchError(result);
    return result;
  },
  ['published-rulebook'],
  { revalidate: 60, tags: ['public-rulebook'] },
);

export async function getPublicRulebookCached(): Promise<AppsScriptResponse<RulebookPublishedPayload>> {
  try {
    return await getCachedPublishedRulebook();
  } catch (error) {
    if (error instanceof RulebookFetchError) return error.response;
    console.error('[rulebook] unable to load published content', error);
    return {
      ok: false,
      error: 'Unable to load the published Rulebook.',
      code: 'RULEBOOK_FETCH_FAILED',
    };
  }
}

export function invalidatePublicRulebookCache(): void {
  revalidateTag('public-rulebook', { expire: 0 });
}
