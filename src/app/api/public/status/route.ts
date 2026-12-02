import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript } from '@/lib/appsScript';
import { normalizeBdPhone } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const teamCode = String(body.teamCode || '').trim().toUpperCase();
    const leaderPhone = normalizeBdPhone(String(body.leaderPhone || ''));

    if (!teamCode || !leaderPhone) {
      return NextResponse.json(
        { ok: false, error: 'Enter a valid Team Code and registered phone number.' },
        { status: 400 }
      );
    }

    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const result = await callAppsScript(
      'public.lookupStatus',
      { teamCode, leaderPhone },
      { clientIp }
    );

    return NextResponse.json(result, { status: result.ok ? 200 : 404 });
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid lookup request.' }, { status: 400 });
  }
}
