import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { readJsonObject } from '@/lib/api';
import { callAppsScript, getManagerTokenFromCookies } from '@/lib/appsScript';
import { invalidatePublicRulebookCache } from '@/lib/rulebookServer';

export const dynamic = 'force-dynamic';

const ACTIONS: Record<string, string> = {
  get: 'manager.getRulebook',
  saveSettings: 'manager.saveRulebookSettings',
  saveSection: 'manager.saveRulebookSection',
  addSection: 'manager.addRulebookSection',
  deleteSection: 'manager.deleteRulebookSection',
  reorderSection: 'manager.reorderRulebookSection',
  saveBlock: 'manager.saveRulebookBlock',
  addBlock: 'manager.addRulebookBlock',
  deleteBlock: 'manager.deleteRulebookBlock',
  reorderBlock: 'manager.reorderRulebookBlock',
  saveDraft: 'manager.saveRulebookDraft',
  publish: 'manager.publishRulebook',
  restoreVersion: 'manager.restoreRulebookVersion',
};

function failureStatus(error: string | undefined): number {
  return error && /authentication|required|session|unauthorized/i.test(error) ? 401 : 400;
}

export async function GET() {
  const token = await getManagerTokenFromCookies();
  if (!token) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const result = await callAppsScript('manager.getRulebook', {}, { sessionToken: token });
  return NextResponse.json(result, { status: result.ok ? 200 : failureStatus(result.error) });
}

export async function POST(request: NextRequest) {
  const token = await getManagerTokenFromCookies();
  if (!token) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(request);
  if (!body || typeof body.action !== 'string' || !ACTIONS[body.action]) {
    return NextResponse.json({ ok: false, error: 'Invalid Rulebook action.' }, { status: 400 });
  }

  const { action, ...payload } = body;
  const result = await callAppsScript(ACTIONS[action], payload, { sessionToken: token });
  if (result.ok && action === 'publish') {
    invalidatePublicRulebookCache();
    revalidatePath('/rules');
    revalidatePath('/api/public/rules');
  }
  return NextResponse.json(result, { status: result.ok ? 200 : failureStatus(result.error) });
}
