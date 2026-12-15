import 'server-only';

import { Rest } from 'ably';
import { buildPublicLeaderboard } from './leaderboard';
import { getPublicLeaderboardFresh, invalidatePublicLeaderboardCache } from './leaderboardServer';
import type { ManagerLeaderboardData, PublicLeaderboardSnapshot } from './leaderboardTypes';
import { LEADERBOARD_REALTIME_CHANNEL, LEADERBOARD_REALTIME_EVENT } from './leaderboardRealtime';

let restClient: Rest | null = null;
let cachedApiKey = '';

export function isLeaderboardRealtimeConfigured(): boolean {
  return Boolean(process.env.ABLY_API_KEY?.trim());
}

export function getAblyRestClient(): Rest | null {
  const apiKey = process.env.ABLY_API_KEY?.trim();
  if (!apiKey) return null;

  if (!restClient || cachedApiKey !== apiKey) {
    restClient = new Rest({ key: apiKey });
    cachedApiKey = apiKey;
  }
  return restClient;
}

async function publishSnapshot(snapshot: PublicLeaderboardSnapshot): Promise<void> {
  try {
    const size = new TextEncoder().encode(JSON.stringify(snapshot)).byteLength;
    if (size > 50_000) {
      console.error('Leaderboard snapshot is too large for Ably; polling will deliver the update.');
      return;
    }

    const client = getAblyRestClient();
    if (!client) return;
    await client.channels
      .get(LEADERBOARD_REALTIME_CHANNEL)
      .publish(LEADERBOARD_REALTIME_EVENT, snapshot);
  } catch (error) {
    console.error('Failed to publish the live leaderboard update; polling remains available.', error);
  }
}

export async function publishLeaderboardUpdate(data?: ManagerLeaderboardData): Promise<void> {
  invalidatePublicLeaderboardCache();
  if (!data) {
    console.error('Apps Script saved a leaderboard change without returning the updated data.');
    return;
  }
  if (!isLeaderboardRealtimeConfigured()) return;

  await publishSnapshot(buildPublicLeaderboard(data));
}

export async function publishPublicLeaderboardUpdate(): Promise<void> {
  invalidatePublicLeaderboardCache();
  if (!isLeaderboardRealtimeConfigured()) return;

  try {
    const result = await getPublicLeaderboardFresh();
    if (!result.ok || !result.data) {
      console.error(
        'Failed to reload the public leaderboard after a roster update; polling will deliver the update.',
        result.error,
      );
      return;
    }
    await publishSnapshot(result.data);
  } catch (error) {
    console.error(
      'Failed to reload the public leaderboard after a roster update; polling will deliver the update.',
      error,
    );
  }
}
