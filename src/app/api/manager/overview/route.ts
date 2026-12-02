import { NextResponse } from 'next/server';
import { callAppsScript, getManagerTokenFromCookies } from '@/lib/appsScript';

export const dynamic = 'force-dynamic';

export async function GET() {
  const token = await getManagerTokenFromCookies();
  if (!token) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  const result = await callAppsScript('manager.getOverview', {}, { sessionToken: token });
  return NextResponse.json(result, { status: result.ok ? 200 : 401 });
}
