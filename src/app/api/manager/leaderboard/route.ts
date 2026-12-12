import { NextResponse } from 'next/server';
import { callAppsScript, getManagerTokenFromCookies } from '@/lib/appsScript';
import type { ManagerLeaderboardData } from '@/lib/leaderboardTypes';

export const dynamic = 'force-dynamic';

export async function GET() {
  const token = await getManagerTokenFromCookies();
  if (!token) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const result = await callAppsScript<ManagerLeaderboardData>('manager.getLeaderboard', {}, {
    sessionToken: token,
  });
  const expired = !result.ok && /session/i.test(result.error || '');
  return NextResponse.json(result, { status: result.ok ? 200 : expired ? 401 : 502 });
}
