import type { GameMode } from './types';
import {
  DEFAULT_LEADERBOARD_PLACEMENT_POINTS,
  DEFAULT_LEADERBOARD_TIEBREAKERS,
  LEADERBOARD_MAPS,
  LEADERBOARD_MODES,
  LEADERBOARD_PLAYER_COUNT,
  type LeaderboardEntry,
  type LeaderboardMap,
  type LeaderboardMatch,
  type LeaderboardMatchStatus,
  type LeaderboardModeData,
  type LeaderboardRawData,
  type LeaderboardResult,
  type LeaderboardScoring,
  type LeaderboardTiebreaker,
  type ManagerLeaderboardData,
  type PublicLeaderboardFragger,
  type PublicLeaderboardMatch,
  type PublicLeaderboardMatchResult,
  type PublicLeaderboardMode,
  type PublicLeaderboardSnapshot,
  type PublicLeaderboardStanding,
} from './leaderboardTypes';

function roundPoints(value: number): number {
  return Math.round(value * 100) / 100;
}

function finiteNumber(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function nonNegativeInteger(value: unknown): number {
  const number = Math.floor(finiteNumber(value, 0));
  return number >= 0 ? number : 0;
}

export function isGameMode(value: unknown): value is GameMode {
  return typeof value === 'string' && (LEADERBOARD_MODES as readonly string[]).includes(value);
}

export function isLeaderboardMap(value: unknown): value is LeaderboardMap {
  return typeof value === 'string' && (LEADERBOARD_MAPS as readonly string[]).includes(value);
}

export function isLeaderboardMatchStatus(value: unknown): value is LeaderboardMatchStatus {
  return value === 'DRAFT' || value === 'PUBLISHED';
}

export function isLeaderboardTiebreaker(value: unknown): value is LeaderboardTiebreaker {
  return value === 'KILLS' || value === 'BOOYAH';
}

/** A mode always has at least one day; the manager can expose an empty Day 2 tab. */
export const MIN_LEADERBOARD_DAY_COUNT = 1;

export function normalizeMatchDay(value: unknown): number {
  const day = Math.floor(finiteNumber(value, 1));
  if (day < 1) return 1;
  return day > 99 ? 99 : day;
}

export function getLeaderboardDayNumbers(
  matches: readonly LeaderboardMatch[]
): number[] {
  const highest = matches.reduce(
    (max, match) => Math.max(max, normalizeMatchDay(match.day)),
    MIN_LEADERBOARD_DAY_COUNT
  );
  return Array.from({ length: highest }, (_, index) => index + 1);
}

export function getPlayerCount(mode: GameMode): number {
  return LEADERBOARD_PLAYER_COUNT[mode];
}

export function createDefaultScoring(mode: GameMode): LeaderboardScoring {
  return {
    mode,
    placementPoints: [...DEFAULT_LEADERBOARD_PLACEMENT_POINTS],
    killPoint: 1,
    booyahBonus: 0,
    penalty: 0,
    tiebreakers: [...DEFAULT_LEADERBOARD_TIEBREAKERS],
    updatedTime: '',
    updatedBy: '',
  };
}

export function normalizeScoring(
  raw: Partial<LeaderboardScoring> | undefined,
  mode: GameMode
): LeaderboardScoring {
  const fallback = createDefaultScoring(mode);
  const placementPoints = Array.isArray(raw?.placementPoints)
    ? raw.placementPoints.map(
        (value) => Math.max(0, Math.round(finiteNumber(value, 0) * 100) / 100)
      )
    : fallback.placementPoints;
  const tiebreakers: LeaderboardTiebreaker[] = [];
  if (Array.isArray(raw?.tiebreakers)) {
    raw.tiebreakers.forEach((value) => {
      if (isLeaderboardTiebreaker(value) && !tiebreakers.includes(value)) {
        tiebreakers.push(value);
      }
    });
  }
  DEFAULT_LEADERBOARD_TIEBREAKERS.forEach((tiebreaker) => {
    if (!tiebreakers.includes(tiebreaker)) tiebreakers.push(tiebreaker);
  });

  return {
    mode,
    placementPoints: placementPoints.length > 0 ? placementPoints : fallback.placementPoints,
    killPoint: Math.max(0, finiteNumber(raw?.killPoint, fallback.killPoint)),
    booyahBonus: Math.max(0, finiteNumber(raw?.booyahBonus, fallback.booyahBonus)),
    penalty: Math.max(0, finiteNumber(raw?.penalty, fallback.penalty)),
    tiebreakers,
    updatedTime: typeof raw?.updatedTime === 'string' ? raw.updatedTime : '',
    updatedBy: typeof raw?.updatedBy === 'string' ? raw.updatedBy : '',
  };
}

export function createEmptyModeData(mode: GameMode): LeaderboardModeData {
  return {
    mode,
    entries: [],
    matches: [],
    results: [],
    scoring: createDefaultScoring(mode),
  };
}

export function calculateResultPoints(
  placement: number,
  kills: readonly number[],
  scoring: LeaderboardScoring
): number {
  const safePlacement = Math.max(1, Math.floor(finiteNumber(placement, 1)));
  const placementPoints = finiteNumber(scoring.placementPoints[safePlacement - 1], 0);
  const totalKills = sumKills(kills);
  const booyahBonus =
    safePlacement === 1 ? Math.max(0, finiteNumber(scoring.booyahBonus, 0)) : 0;
  const penalty = Math.max(0, finiteNumber(scoring.penalty, 0));
  return roundPoints(
    placementPoints +
      totalKills * Math.max(0, finiteNumber(scoring.killPoint, 0)) +
      booyahBonus -
      penalty
  );
}

export function sumKills(kills: readonly number[]): number {
  return kills.reduce((total, value) => total + nonNegativeInteger(value), 0);
}

export function formatMatchLabel(matchNumber: number, mapName: string): string {
  return `M${Math.max(1, Math.floor(finiteNumber(matchNumber, 1)))} · ${mapName}`;
}

function compareTiebreaker(
  a: PublicLeaderboardStanding,
  b: PublicLeaderboardStanding,
  tiebreaker: LeaderboardTiebreaker
): number {
  if (tiebreaker === 'KILLS') return b.totalKills - a.totalKills;
  return b.booyahs - a.booyahs;
}

function compareStandings(
  a: PublicLeaderboardStanding,
  b: PublicLeaderboardStanding,
  tiebreakers: readonly LeaderboardTiebreaker[]
): number {
  // Total points are always the primary sort; configured rules only break ties.
  const pointsDifference = b.totalPoints - a.totalPoints;
  if (pointsDifference !== 0) return pointsDifference;

  for (const tiebreaker of tiebreakers) {
    const difference = compareTiebreaker(a, b, tiebreaker);
    if (difference !== 0) return difference;
  }

  return a.entryName.localeCompare(b.entryName, 'en');
}

function sameRanking(
  a: PublicLeaderboardStanding,
  b: PublicLeaderboardStanding,
  tiebreakers: readonly LeaderboardTiebreaker[]
): boolean {
  return (
    a.totalPoints === b.totalPoints &&
    tiebreakers.every((tiebreaker) => compareTiebreaker(a, b, tiebreaker) === 0)
  );
}

function rankStandings(
  standings: PublicLeaderboardStanding[],
  tiebreakers: readonly LeaderboardTiebreaker[]
): PublicLeaderboardStanding[] {
  let rank = 0;
  return standings.map((standing, index) => {
    if (index === 0 || !sameRanking(standing, standings[index - 1], tiebreakers)) {
      rank = index + 1;
    }
    return { ...standing, rank };
  });
}

function buildStandings(
  entries: readonly LeaderboardEntry[],
  results: readonly LeaderboardResult[],
  scoring: LeaderboardScoring
): PublicLeaderboardStanding[] {
  const entryMap = new Map(entries.map((entry) => [entry.entryId, entry]));
  const totals = new Map<string, PublicLeaderboardStanding>();

  results.forEach((result) => {
    const entry = entryMap.get(result.entryId);
    if (!entry) return;
    const kills = Array.isArray(result.kills) ? result.kills : [];
    const current = totals.get(entry.entryId) ?? {
      rank: 0,
      entryId: entry.entryId,
      entryName: entry.entryName,
      players: entry.players,
      totalPoints: 0,
      totalKills: 0,
      booyahs: 0,
      matchesPlayed: 0,
    };
    current.totalPoints = roundPoints(
      current.totalPoints + calculateResultPoints(result.placement, kills, scoring)
    );
    current.totalKills += sumKills(kills);
    current.booyahs += result.placement === 1 ? 1 : 0;
    current.matchesPlayed += 1;
    totals.set(entry.entryId, current);
  });

  const sorted = [...totals.values()].sort((a, b) =>
    compareStandings(a, b, scoring.tiebreakers)
  );
  return rankStandings(sorted, scoring.tiebreakers);
}

function buildTopFraggers(
  entries: readonly LeaderboardEntry[],
  results: readonly LeaderboardResult[]
): PublicLeaderboardFragger[] {
  const entryMap = new Map(entries.map((entry) => [entry.entryId, entry]));
  const totals = new Map<
    string,
    {
      entryId: string;
      entryName: string;
      playerName: string;
      kills: number;
      matchesPlayed: number;
    }
  >();

  results.forEach((result) => {
    const entry = entryMap.get(result.entryId);
    if (!entry) return;
    const kills = Array.isArray(result.kills) ? result.kills : [];
    for (let index = 0; index < getPlayerCount(entry.mode); index += 1) {
      const playerName = entry.players[index] || `${entry.entryName} P${index + 1}`;
      const key = `${entry.entryId}:${index}`;
      const current = totals.get(key) ?? {
        entryId: entry.entryId,
        entryName: entry.entryName,
        playerName,
        kills: 0,
        matchesPlayed: 0,
      };
      current.kills += nonNegativeInteger(kills[index]);
      current.matchesPlayed += 1;
      totals.set(key, current);
    }
  });

  const sorted = [...totals.values()].sort(
    (a, b) => b.kills - a.kills || a.playerName.localeCompare(b.playerName, 'en')
  );

  let rank = 0;
  let previousKills: number | null = null;
  return sorted.slice(0, 10).map((item, index) => {
    if (previousKills === null || item.kills !== previousKills) {
      rank = index + 1;
    }
    previousKills = item.kills;
    return { ...item, rank };
  });
}

function buildMatchSummaries(
  matches: readonly LeaderboardMatch[],
  entries: readonly LeaderboardEntry[],
  results: readonly LeaderboardResult[],
  scoring: LeaderboardScoring
): PublicLeaderboardMatch[] {
  const entryMap = new Map(entries.map((entry) => [entry.entryId, entry]));
  const resultsByMatch = new Map<string, LeaderboardResult[]>();
  results.forEach((result) => {
    const list = resultsByMatch.get(result.matchId) ?? [];
    list.push(result);
    resultsByMatch.set(result.matchId, list);
  });

  return [...matches]
    .sort(
      (a, b) =>
        normalizeMatchDay(a.day) - normalizeMatchDay(b.day) ||
        a.matchNumber - b.matchNumber
    )
    .map((match) => {
      const matchResults: PublicLeaderboardMatchResult[] = (resultsByMatch.get(match.matchId) ?? [])
        .map((result) => {
          const entry = entryMap.get(result.entryId);
          if (!entry) return null;
          const kills = Array.isArray(result.kills) ? result.kills : [];
          return {
            entryId: entry.entryId,
            entryName: entry.entryName,
            placement: result.placement,
            kills,
            totalKills: sumKills(kills),
            points: calculateResultPoints(result.placement, kills, scoring),
          };
        })
        .filter((result): result is PublicLeaderboardMatchResult => result !== null)
        .sort(
          (a, b) =>
            a.placement - b.placement ||
            b.totalKills - a.totalKills ||
            a.entryName.localeCompare(b.entryName, 'en')
        );

      const winners = matchResults.filter((result) => result.placement === 1);
      const winner = winners.reduce<PublicLeaderboardMatchResult | null>((best, result) => {
        if (!best) return result;
        if (result.points !== best.points) return result.points > best.points ? result : best;
        return result.totalKills > best.totalKills ? result : best;
      }, null);

      return {
        matchId: match.matchId,
        matchNumber: match.matchNumber,
        day: normalizeMatchDay(match.day),
        label: formatMatchLabel(match.matchNumber, match.mapName),
        mapName: match.mapName,
        winner,
        totalKills: matchResults.reduce((total, result) => total + result.totalKills, 0),
        results: matchResults,
      };
    });
}

function latestTimestamp(values: readonly string[]): string {
  let latest = '';
  values.forEach((value) => {
    if (!value) return;
    if (!latest) {
      latest = value;
      return;
    }
    const currentMs = Date.parse(value);
    const latestMs = Date.parse(latest);
    if (Number.isFinite(currentMs) && (!Number.isFinite(latestMs) || currentMs > latestMs)) {
      latest = value;
    }
  });
  return latest;
}

function buildModeSnapshot(
  modeData: LeaderboardModeData | undefined,
  mode: GameMode
): PublicLeaderboardMode {
  const safeModeData = modeData ?? createEmptyModeData(mode);
  const scoring = normalizeScoring(safeModeData.scoring, mode);
  const publishedMatches = (safeModeData.matches ?? []).filter(
    (match) => match.status === 'PUBLISHED'
  );
  const publishedIds = new Set(publishedMatches.map((match) => match.matchId));
  const publishedResults = (safeModeData.results ?? []).filter(
    (result) => result.mode === mode && publishedIds.has(result.matchId)
  );

  return {
    mode,
    hasPublishedMatches: publishedMatches.length > 0,
    publishedMatchCount: publishedMatches.length,
    standings: buildStandings(safeModeData.entries ?? [], publishedResults, scoring),
    topFraggers: buildTopFraggers(safeModeData.entries ?? [], publishedResults),
    matches: buildMatchSummaries(publishedMatches, safeModeData.entries ?? [], publishedResults, scoring),
    scoring,
    lastUpdated: latestTimestamp([
      ...publishedMatches.map((match) => match.updatedTime),
      ...publishedResults.map((result) => result.updatedTime),
      scoring.updatedTime,
    ]),
  };
}

/**
 * The single standings implementation used by both the public page and the
 * Control Room live preview. Public callers only receive published matches.
 */
export function buildPublicLeaderboard(
  raw: LeaderboardRawData,
  generatedAt = new Date().toISOString()
): PublicLeaderboardSnapshot {
  const modes = {} as Record<GameMode, PublicLeaderboardMode>;
  LEADERBOARD_MODES.forEach((mode) => {
    modes[mode] = buildModeSnapshot(raw.modes?.[mode], mode);
  });

  return {
    tournamentName: raw.tournamentName || 'Baliadangi BOOYAH Cup R1',
    organizerName: raw.organizerName || 'Baliadangi BOOYAH Community',
    generatedAt,
    modes,
  };
}

export function buildPublishedRawFromManager(
  data: ManagerLeaderboardData
): LeaderboardRawData {
  const modes = {} as Record<GameMode, LeaderboardModeData>;
  LEADERBOARD_MODES.forEach((mode) => {
    const modeData = data.modes[mode] ?? createEmptyModeData(mode);
    const publishedMatches = modeData.matches.filter((match) => match.status === 'PUBLISHED');
    const publishedIds = new Set(publishedMatches.map((match) => match.matchId));
    modes[mode] = {
      ...modeData,
      matches: publishedMatches,
      results: modeData.results.filter((result) => publishedIds.has(result.matchId)),
    };
  });

  return {
    tournamentName: data.tournamentName,
    organizerName: data.organizerName,
    modes,
  };
}

export function getEntryResultCount(
  results: readonly LeaderboardResult[],
  entryId: string
): number {
  return results.filter((result) => result.entryId === entryId).length;
}

export function findMatch(
  modeData: LeaderboardModeData | undefined,
  matchId: string | null
): LeaderboardMatch | null {
  if (!modeData || !matchId) return null;
  return modeData.matches.find((match) => match.matchId === matchId) ?? null;
}

export function sortMatches(matches: readonly LeaderboardMatch[]): LeaderboardMatch[] {
  return [...matches].sort(
    (a, b) =>
      normalizeMatchDay(a.day) - normalizeMatchDay(b.day) ||
      a.matchNumber - b.matchNumber
  );
}
