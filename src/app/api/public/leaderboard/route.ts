import { NextResponse } from 'next/server';
import { getPublicLeaderboardCached, getPublicLeaderboardFresh } from '@/lib/leaderboardServer';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const fresh = new URL(request.url).searchParams.get('fresh') === '1';
  const result = fresh
    ? await getPublicLeaderboardFresh()
    : await getPublicLeaderboardCached();
  return NextResponse.json(result, {
    status: result.ok ? 200 : 502,
    headers: fresh
      ? { 'Cache-Control': 'no-store' }
      : result.ok
      ? {
          'Cache-Control': 'public, max-age=0, s-maxage=5, stale-while-revalidate=10',
        }
      : { 'Cache-Control': 'no-store' },
  });
}
