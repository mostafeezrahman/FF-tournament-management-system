import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript } from '@/lib/appsScript';
import { normalizeBdPhone } from '@/lib/validation';

export async function POST(req: NextRequest) {
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, error: 'Invalid registration check request.' }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const mode = String(payload.mode || '').trim().toUpperCase();
  const leaderPhone = normalizeBdPhone(String(payload.leaderPhone || ''));
  if (!['SOLO', 'DUO', 'SQUAD'].includes(mode)) {
    return NextResponse.json({ ok: false, error: 'Select a valid tournament mode.' }, { status: 400 });
  }
  if (!leaderPhone) {
    return NextResponse.json(
      { ok: false, error: 'Enter a valid 11-digit Bangladesh captain phone number (01XXXXXXXXX).' },
      { status: 400 }
    );
  }

  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const result = await callAppsScript<{ alreadyRegistered: boolean }>(
    'public.checkRegistration',
    { mode, leaderPhone },
    { clientIp }
  );
  if (result.ok && typeof result.data?.alreadyRegistered !== 'boolean') {
    return NextResponse.json(
      { ok: false, error: 'Unable to verify whether this phone has an active registration.' },
      { status: 502 }
    );
  }

  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
