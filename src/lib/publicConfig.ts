import { cache } from 'react';
import { callAppsScript, isBackendConfigured, type AppsScriptResponse } from './appsScript';
import type { PublicTournamentConfig } from './types';

/**
 * Safe defaults so the shared footer can render even when the tournament
 * backend is unavailable, still in setup mode, or has no configuration yet.
 */
export const FALLBACK_PUBLIC_CONFIG: PublicTournamentConfig = {
  tournamentName: 'Baliadangi BOOYAH Cup R1',
  organizerName: 'Bengal Esports Community',
  description: '',
  registrationStatus: 'OPEN',
  tournamentStartIso: '',
  tournamentEndIso: '',
  enabledModes: ['SOLO', 'DUO', 'SQUAD'],
  fees: { SOLO: 100, DUO: 200, SQUAD: 400 },
  maxSlots: { SOLO: 48, DUO: 24, SQUAD: 12 },
  registeredCounts: { SOLO: 0, DUO: 0, SQUAD: 0 },
  prizePool: '10,000 BDT',
  bkashNumber: '',
  nagadNumber: '',
  paymentInstructions: '',
  rulesText: '',
  contactInfo: '',
  announcement: '',
  heroBannerUrl: '',
  eventLogoUrl: '',
  newsPosts: [],
  newsTickerText: '',
  newsTickerTextBn: '',
};

/**
 * Cached per-request so the page and the root layout share one backend call.
 */
export const getPublicConfigResponse = cache(
  async (): Promise<AppsScriptResponse<PublicTournamentConfig>> => {
    if (!isBackendConfigured()) {
      return {
        ok: false,
        error: 'Backend is not configured yet. Organizer must set APPS_SCRIPT_URL.',
        code: 'NOT_CONFIGURED',
      };
    }

    try {
      return await callAppsScript<PublicTournamentConfig>('public.getConfig');
    } catch (error) {
      console.error('[public-config] unable to load tournament configuration', error);
      return {
        ok: false,
        error: 'Unable to load live event details from the tournament sheet.',
        code: 'CONFIG_FETCH_FAILED',
      };
    }
  }
);

export const getFooterConfig = cache(async (): Promise<PublicTournamentConfig> => {
  const response = await getPublicConfigResponse();
  return response.ok && response.data ? response.data : FALLBACK_PUBLIC_CONFIG;
});
