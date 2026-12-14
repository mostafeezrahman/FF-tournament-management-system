import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { signSessionCookie, verifyAndExtractSessionCookie } from '@/lib/appsScript';

export const ACCOUNT_COOKIE_NAME = 'bbc_account_session';
export const ACCOUNT_SESSION_SECONDS = 14 * 24 * 60 * 60;

export async function getAccountTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return verifyAndExtractSessionCookie(cookieStore.get(ACCOUNT_COOKIE_NAME)?.value);
}

export function setAccountSessionCookie(response: NextResponse, rawToken: string): void {
  response.cookies.set(ACCOUNT_COOKIE_NAME, signSessionCookie(rawToken), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: ACCOUNT_SESSION_SECONDS,
  });
}
