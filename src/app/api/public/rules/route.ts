import { NextResponse } from 'next/server';
import { getPublicRulebookCached } from '@/lib/rulebookServer';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await getPublicRulebookCached();
  return NextResponse.json(result, {
    status: result.ok ? 200 : 502,
    headers: {
      'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=30',
    },
  });
}
