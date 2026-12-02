import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript, MANAGER_COOKIE_NAME, signSessionCookie } from '@/lib/appsScript';

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === 'production' && !process.env.COOKIE_SIGNING_SECRET?.trim()) {
    return NextResponse.json(
      { ok: false, error: 'Server authentication is not configured.' },
      { status: 503 }
    );
  }

  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ ok: false, error: 'Email and password are required.' }, { status: 400 });
    }

    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const result = await callAppsScript<{ sessionToken: string; email: string; role: string }>(
      'manager.login',
      { email, password },
      { clientIp }
    );

    if (!result.ok || !result.data?.sessionToken) {
      return NextResponse.json({ ok: false, error: result.error || 'Authentication failed.' }, { status: 401 });
    }

    const response = NextResponse.json({
      ok: true,
      data: { email: result.data.email, role: result.data.role },
    });

    response.cookies.set(MANAGER_COOKIE_NAME, signSessionCookie(result.data.sessionToken), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 60 * 60 * 4,
    });

    return response;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid login payload.' }, { status: 400 });
  }
}
