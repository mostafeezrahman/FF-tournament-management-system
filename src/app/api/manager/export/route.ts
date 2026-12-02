import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript, getManagerTokenFromCookies } from '@/lib/appsScript';

export async function GET(req: NextRequest) {
  const token = await getManagerTokenFromCookies();
  if (!token) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('mode') || 'ALL';
  const status = searchParams.get('status') || 'ALL';

  const result = await callAppsScript<{ csv: string }>(
    'manager.exportCsv',
    { mode, status },
    { sessionToken: token }
  );

  if (!result.ok || !result.data?.csv) {
    return NextResponse.json({ ok: false, error: result.error || 'Export failed.' }, { status: 400 });
  }

  return new NextResponse(result.data.csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="tournament-teams-${mode.toLowerCase()}-${Date.now()}.csv"`,
    },
  });
}
