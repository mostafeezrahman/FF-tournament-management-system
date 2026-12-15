import { NextResponse } from 'next/server';
import { verifyAccountSessionFromCookies } from '@/lib/account/server';
import { getPublicLeaderboardCached, getPublicLeaderboardFresh } from '@/lib/leaderboardServer';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = await verifyAccountSessionFromCookies();
  if (session.status === 'error') {
    return NextResponse.json(
      { ok: false, error: session.error },
      { status: 502, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  if (session.status === 'unauthenticated') {
    return NextResponse.json(
      { ok: false, error: 'Authentication required.' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const fresh = new URL(request.url).searchParams.get('fresh') === '1';
  const result = fresh
    ? await getPublicLeaderboardFresh()
    : await getPublicLeaderboardCached();
  return NextResponse.json(result, {
    status: result.ok ? 200 : 502,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
