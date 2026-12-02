import { NextResponse } from 'next/server';
import { callAppsScript, getManagerTokenFromCookies, MANAGER_COOKIE_NAME } from '@/lib/appsScript';

export async function POST() {
  const token = await getManagerTokenFromCookies();
  if (token) {
    await callAppsScript('manager.logout', {}, { sessionToken: token });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(MANAGER_COOKIE_NAME);
  return res;
}
