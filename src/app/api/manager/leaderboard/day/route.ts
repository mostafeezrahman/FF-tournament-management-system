import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript, getManagerTokenFromCookies } from '@/lib/appsScript';
import { readJsonObject } from '@/lib/api';
import { invalidatePublicLeaderboardCache } from '@/lib/leaderboardServer';
import type { LeaderboardMutationResult } from '@/lib/leaderboardTypes';

export async function POST(req: NextRequest) {
  const token = await getManagerTokenFromCookies();
  if (!token) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const operation = body.operation;
  if (operation !== 'add' && operation !== 'delete') {
    return NextResponse.json({ ok: false, error: 'Choose a valid day operation.' }, { status: 400 });
  }

  const result = await callAppsScript<LeaderboardMutationResult>(
    operation === 'add' ? 'manager.addLeaderboardDay' : 'manager.deleteLeaderboardDay',
    body,
    { sessionToken: token }
  );
  if (result.ok && operation === 'delete') invalidatePublicLeaderboardCache();
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
