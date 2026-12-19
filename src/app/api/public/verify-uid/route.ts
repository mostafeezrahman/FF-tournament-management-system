import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript } from '@/lib/appsScript';

export async function POST(req: NextRequest) {
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, code: 'INVALID_REQUEST', error: 'Invalid UID verification request.' }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const uid = typeof payload.uid === 'string' ? payload.uid.trim() : '';
  if (!/^\d{6,12}$/.test(uid)) {
    return NextResponse.json(
      { ok: false, code: 'INVALID_UID', error: 'Enter a valid numeric UID (6-12 digits).' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const apiKey = process.env.VOLSEVER_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, code: 'API_NOT_CONFIGURED', error: 'Server API configuration is missing.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const target = new URL('https://gate.volsever.com/proxy/api/game/free-fire-global');
  target.searchParams.set('id', uid);

  try {
    const response = await fetch(target, {
      headers: {
        'X-API-KEY': apiKey,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });

    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }

    const provider = parsed as
      | {
          status?: boolean;
          code?: number | string;
          message?: string;
          data?: { user_id?: string | number; username?: string; nickname?: string; region?: string };
          username?: string;
        }
      | null;

    if (response.status === 429) {
      return NextResponse.json(
        { ok: false, code: 'PROVIDER_RATE_LIMIT', error: 'API request limit reached. Please try again later.' },
        { status: 429, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (!response.ok) {
      const notFound =
        response.status === 404 ||
        provider?.status === false ||
        provider?.code === 404 ||
        /not found/i.test(provider?.message || '');
      return NextResponse.json(
        {
          ok: false,
          code: notFound ? 'PLAYER_NOT_FOUND' : 'API_REQUEST_FAILED',
          error: provider?.message || (notFound ? 'Player not found.' : 'The player API request failed.'),
        },
        { status: notFound ? 404 : response.status >= 500 ? 502 : response.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const username =
      provider?.data?.username ??
      provider?.data?.nickname ??
      provider?.username;

    if (provider?.status === false || provider?.code === 404 || !username) {
      return NextResponse.json(
        { ok: false, code: 'PLAYER_NOT_FOUND', error: 'Player not found.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const providerUid = provider?.data?.user_id;
    if (providerUid !== undefined && providerUid !== null && String(providerUid).trim() !== uid) {
      return NextResponse.json(
        {
          ok: false,
          code: 'UID_RESPONSE_MISMATCH',
          error: 'The verification provider returned a different UID. Please verify the UID again.',
        },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    void callAppsScript('public.storeUidVerification', {
      uid,
      ign: String(username).trim(),
    });

    return NextResponse.json(
      {
        ok: true,
        data: {
          uid,
          ign: String(username).trim(),
          region: provider?.data?.region ?? null,
        },
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Volsever request failed:', error);
    return NextResponse.json(
      { ok: false, code: 'API_REQUEST_FAILED', error: 'The player API request failed.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
