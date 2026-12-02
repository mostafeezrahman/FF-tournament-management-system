import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript, getManagerTokenFromCookies } from '@/lib/appsScript';
import { readJsonObject } from '@/lib/api';

export async function POST(req: NextRequest) {
  const token = await getManagerTokenFromCookies();
  if (!token) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const result = await callAppsScript('manager.decidePayment', body, { sessionToken: token });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
