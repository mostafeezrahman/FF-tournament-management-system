import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript } from '@/lib/appsScript';
import { getAccountTokenFromCookies } from '@/lib/account/server';
import type { PlayerEntry } from '@/lib/types';
import { validateRegistrationPayload } from '@/lib/validation';
import type { RegistrationSubmission } from '@/lib/validation';
import { createRegistrationIssue, playerCountForMode } from '@/lib/validation/registration';

function isPlayerSubmission(value: unknown): value is PlayerEntry {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const player = value as Record<string, unknown>;
  return typeof player.name === 'string' && typeof player.uid === 'string';
}

function isRegistrationSubmission(value: unknown): value is RegistrationSubmission {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const body = value as Record<string, unknown>;
  return (
    ['SOLO', 'DUO', 'SQUAD'].includes(String(body.mode)) &&
    typeof body.teamName === 'string' &&
    typeof body.leaderName === 'string' &&
    typeof body.leaderPhone === 'string' &&
    Array.isArray(body.players) &&
    body.players.every(isPlayerSubmission) &&
    (body.subName === undefined || typeof body.subName === 'string') &&
    (body.subUid === undefined || typeof body.subUid === 'string') &&
    (body.paymentMethod === 'BKASH' || body.paymentMethod === 'NAGAD') &&
    typeof body.senderPhone === 'string' &&
    typeof body.transactionId === 'string' &&
    typeof body.amount === 'number' &&
    typeof body.rulebookAccepted === 'boolean'
  );
}

export async function POST(req: NextRequest) {
  const accountToken = await getAccountTokenFromCookies();
  if (!accountToken) {
    return NextResponse.json(
      { ok: false, code: 'AUTH_REQUIRED', error: 'An account is needed to continue.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const accountSession = await callAppsScript<{ session: unknown | null }>(
    'account.getSession',
    {},
    { sessionToken: accountToken },
  );
  if (!accountSession.ok) {
    return NextResponse.json(
      { ok: false, error: accountSession.error || 'Unable to verify your account.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  if (!accountSession.data?.session) {
    return NextResponse.json(
      { ok: false, code: 'AUTH_REQUIRED', error: 'An account is needed to continue.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const rawBody: unknown = await req.json().catch(() => null);
  if (!isRegistrationSubmission(rawBody)) {
    return NextResponse.json({ ok: false, error: 'Malformed registration request.' }, { status: 400 });
  }

  const body = rawBody;
  const issues = validateRegistrationPayload(body);
  if (body.players.length > playerCountForMode(body.mode)) {
    issues.unshift(createRegistrationIssue('mode', 'PLAYER_COUNT', 'en'));
  }
  if (issues.length > 0) {
    return NextResponse.json(
      { ok: false, error: issues[0].message, errors: issues },
      { status: 400 }
    );
  }

  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const result = await callAppsScript('public.register', body as unknown as Record<string, unknown>, {
    clientIp, sessionToken: accountToken,
  });

  const status = result.ok
    ? 200
    : result.code === 'AUTH_REQUIRED'
      ? 401
      : result.code === 'DAILY_LIMIT_REACHED'
        ? 429
        : result.errors?.length
          ? 400
          : 502;
  return NextResponse.json(result, { status });
}
