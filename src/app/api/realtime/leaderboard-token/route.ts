import { NextResponse } from 'next/server';
import { getAblyRestClient } from '@/lib/leaderboardRealtimeServer';
import { LEADERBOARD_REALTIME_CHANNEL } from '@/lib/leaderboardRealtime';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const client = getAblyRestClient();
  if (!client) {
    return NextResponse.json(
      { ok: false, error: 'Leaderboard realtime is not configured.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const tokenRequest = await client.auth.createTokenRequest({
      capability: { [LEADERBOARD_REALTIME_CHANNEL]: ['subscribe'] },
    });
    return NextResponse.json(tokenRequest, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to issue an Ably leaderboard subscriber token.', error);
    return NextResponse.json(
      { ok: false, error: 'Unable to connect to live leaderboard updates.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
