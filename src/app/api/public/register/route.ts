import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript } from '@/lib/appsScript';
import { RegistrationSubmission, validateRegistrationPayload } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RegistrationSubmission;
    const validationError = validateRegistrationPayload(body);
    if (validationError) {
      return NextResponse.json({ ok: false, error: validationError }, { status: 400 });
    }

    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const result = await callAppsScript('public.register', body as unknown as Record<string, unknown>, { clientIp });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false, error: 'Malformed registration request.' }, { status: 400 });
  }
}
