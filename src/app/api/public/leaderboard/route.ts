import { NextResponse } from 'next/server';
import { getPublicLeaderboardCached } from '@/lib/leaderboardServer';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await getPublicLeaderboardCached();
  return NextResponse.json(result, {
    status: result.ok ? 200 : 502,
    headers: result.ok
      ? {
          'Cache-Control': 'public, max-age=0, s-maxage=5, stale-while-revalidate=10',
        }
      : { 'Cache-Control': 'no-store' },
  });
}
