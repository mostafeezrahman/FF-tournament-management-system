import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript } from '@/lib/appsScript';
import type { RegistrationField } from '@/lib/validation/registration';

const availableFields = new Set<RegistrationField>([
  'mode',
  'teamName',
  'leaderPhone',
  'subName',
  'subUid',
  'players.0.name',
  'players.0.uid',
  'players.1.name',
  'players.1.uid',
  'players.2.name',
  'players.2.uid',
  'players.3.name',
  'players.3.uid',
]);

export async function POST(req: NextRequest) {
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, error: 'Invalid availability check request.' }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const mode = String(payload.mode || '').trim().toUpperCase();
  const field = String(payload.field || '') as RegistrationField;
  const value = typeof payload.value === 'string' ? payload.value : '';
  if (!['SOLO', 'DUO', 'SQUAD'].includes(mode) || !availableFields.has(field)) {
    return NextResponse.json(
      { ok: false, error: 'Choose a valid mode and registration field.' },
      { status: 400 }
    );
  }

  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const result = await callAppsScript(
    'public.checkRegistrationAvailability',
    { mode, field, value },
    { clientIp }
  );
  const status = result.ok ? 200 : result.errors?.length ? 400 : 502;
  return NextResponse.json(result, { status });
}
