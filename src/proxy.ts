import { NextResponse, type NextRequest } from 'next/server';
import { ACCOUNT_COOKIE_NAME } from '@/lib/account/constants';
import { verifyAndExtractSessionCookie } from '@/lib/appsScript';

const signInUrl = '/signin?message=signin-required&next=%2Fleaderboard';

export function proxy(request: NextRequest) {
  const cookie = request.cookies.get(ACCOUNT_COOKIE_NAME)?.value;
  if (verifyAndExtractSessionCookie(cookie)) return NextResponse.next();

  return NextResponse.redirect(new URL(signInUrl, request.url));
}

export const config = {
  matcher: ['/leaderboard/:path*'],
};
