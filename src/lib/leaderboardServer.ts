import { callAppsScript, type AppsScriptResponse } from './appsScript';
import { buildPublicLeaderboard } from './leaderboard';
import type {
  LeaderboardRawData,
  PublicLeaderboardSnapshot,
} from './leaderboardTypes';

const PUBLIC_CACHE_TTL_MS = 5_000;

let cachedSnapshot: { data: PublicLeaderboardSnapshot; expiresAt: number } | null = null;
let inFlight: Promise<AppsScriptResponse<PublicLeaderboardSnapshot>> | null = null;

async function fetchPublicLeaderboard(): Promise<AppsScriptResponse<PublicLeaderboardSnapshot>> {
  const result = await callAppsScript<LeaderboardRawData>('public.getLeaderboard');
  if (!result.ok || !result.data) {
    return {
      ok: false,
      error: result.error || 'Unable to load the public leaderboard.',
      code: result.code || 'LEADERBOARD_FETCH_FAILED',
    };
  }

  const snapshot = buildPublicLeaderboard(result.data);
  cachedSnapshot = {
    data: snapshot,
    expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS,
  };
  return { ok: true, data: snapshot };
}

export async function getPublicLeaderboardFresh(): Promise<
  AppsScriptResponse<PublicLeaderboardSnapshot>
> {
  return fetchPublicLeaderboard();
}

/**
 * Caches the public read for a few seconds per server instance. Vercel also
 * receives matching Cache-Control headers from /api/public/leaderboard, so a
 * burst of visitors does not hit Apps Script for every request.
 */
export async function getPublicLeaderboardCached(): Promise<
  AppsScriptResponse<PublicLeaderboardSnapshot>
> {
  const now = Date.now();
  if (cachedSnapshot && cachedSnapshot.expiresAt > now) {
    return { ok: true, data: cachedSnapshot.data };
  }

  if (inFlight) return inFlight;

  inFlight = fetchPublicLeaderboard().finally(() => {
    inFlight = null;
  });

  return inFlight;
}

export function invalidatePublicLeaderboardCache(): void {
  cachedSnapshot = null;
}
