import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript, getManagerTokenFromCookies } from '@/lib/appsScript';
import { invalidatePublicLeaderboardCache } from '@/lib/leaderboardServer';
import { publishLeaderboardUpdate } from '@/lib/leaderboardRealtimeServer';
import { readJsonObject } from '@/lib/api';
import type { LeaderboardMutationResult } from '@/lib/leaderboardTypes';

export async function POST(req: NextRequest) {
  const token = await getManagerTokenFromCookies();
  if (!token) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const result = await callAppsScript<LeaderboardMutationResult>(
    'manager.saveLeaderboardMatch',
    body,
    { sessionToken: token }
  );
  if (result.ok) {
    if (result.data?.match?.status === 'PUBLISHED') {
      await publishLeaderboardUpdate(result.data.leaderboard);
    } else {
      invalidatePublicLeaderboardCache();
    }
  }
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
