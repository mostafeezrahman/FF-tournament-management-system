import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  callAppsScript,
  signSessionCookie,
  verifyAndExtractSessionCookie,
} from '@/lib/appsScript';
import { ACCOUNT_COOKIE_NAME, ACCOUNT_SESSION_SECONDS } from './constants';

export { ACCOUNT_COOKIE_NAME, ACCOUNT_SESSION_SECONDS } from './constants';

export type AccountSessionVerification =
  | { status: 'authenticated'; sessionToken: string; userId: string }
  | { status: 'unauthenticated' }
  | { status: 'error'; error: string };

export async function getAccountTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return verifyAndExtractSessionCookie(cookieStore.get(ACCOUNT_COOKIE_NAME)?.value);
}

export async function verifyAccountSessionFromCookies(): Promise<AccountSessionVerification> {
  const sessionToken = await getAccountTokenFromCookies();
  if (!sessionToken) return { status: 'unauthenticated' };

  const result = await callAppsScript<{ session: { userId: string } | null }>(
    'account.getSession',
    {},
    { sessionToken },
  );
  if (!result.ok) {
    return {
      status: 'error',
      error: result.error || 'Unable to verify the account session.',
    };
  }

  const userId = result.data?.session?.userId;
  return userId
    ? { status: 'authenticated', sessionToken, userId }
    : { status: 'unauthenticated' };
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
