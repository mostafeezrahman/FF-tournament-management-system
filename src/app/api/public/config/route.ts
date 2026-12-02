import { NextResponse } from 'next/server';
import { callAppsScript, isBackendConfigured } from '@/lib/appsScript';
import { PublicTournamentConfig } from '@/lib/types';
import { normalizeTournamentName } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isBackendConfigured()) {
    return NextResponse.json({ ok: false, unconfigured: true, error: 'Backend not configured.' }, { status: 503 });
  }
  const result = await callAppsScript<PublicTournamentConfig>('public.getConfig');
  if (result.ok && result.data) {
    result.data.tournamentName = normalizeTournamentName(result.data.tournamentName);
    result.data.registrationStatus = 'OPEN';
  }
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
