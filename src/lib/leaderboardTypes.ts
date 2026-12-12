import type { GameMode } from './types';

export type { GameMode } from './types';

/**
 * The only place the allowed leaderboard maps are defined.
 * Change this list and the matching LEADERBOARD_MAPS constant in
 * apps-script/Code.gs together when the map pool changes.
 */
export const LEADERBOARD_MAPS = [
  'Bermuda',
  'Purgatory',
  'Kalahari',
  'NeXTerra',
  'Solara',
] as const;

export type LeaderboardMap = (typeof LEADERBOARD_MAPS)[number];

export const LEADERBOARD_MATCH_STATUSES = ['DRAFT', 'PUBLISHED'] as const;
export type LeaderboardMatchStatus = (typeof LEADERBOARD_MATCH_STATUSES)[number];

/**
 * Total points are always the primary sort. These rules only decide ties.
 * Keep this list in sync with LEADERBOARD_DEFAULT_TIEBREAKERS in apps-script/Code.gs.
 */
export const LEADERBOARD_TIEBREAKERS = ['KILLS', 'BOOYAH'] as const;
export type LeaderboardTiebreaker = (typeof LEADERBOARD_TIEBREAKERS)[number];

export const LEADERBOARD_MODES = ['SOLO', 'DUO', 'SQUAD'] as const satisfies readonly GameMode[];
export type LeaderboardMode = (typeof LEADERBOARD_MODES)[number];

export const LEADERBOARD_PLAYER_COUNT: Record<GameMode, number> = {
  SOLO: 1,
  DUO: 2,
  SQUAD: 4,
};

export const DEFAULT_LEADERBOARD_PLACEMENT_POINTS: readonly number[] = [
  12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0,
];

export const DEFAULT_LEADERBOARD_TIEBREAKERS: readonly LeaderboardTiebreaker[] = [
  'KILLS',
  'BOOYAH',
];

export const LEADERBOARD_TIEBREAKER_LABELS: Record<LeaderboardTiebreaker, string> = {
  KILLS: 'Total kills',
  BOOYAH: 'BOOYAHs (1st places)',
};

export interface LeaderboardEntry {
  entryId: string;
  mode: GameMode;
  registrationId: string;
  entryName: string;
  players: string[];
  isManual: boolean;
  active: boolean;
  createdTime: string;
  updatedTime: string;
}

export interface LeaderboardMatch {
  matchId: string;
  mode: GameMode;
  matchNumber: number;
  /** 1-based tournament day. Stored per match so day tabs survive reloads. */
  day: number;
  mapName: LeaderboardMap;
  status: LeaderboardMatchStatus;
  createdTime: string;
  updatedTime: string;
  updatedBy: string;
}

export interface LeaderboardResult {
  resultId: string;
  matchId: string;
  mode: GameMode;
  entryId: string;
  placement: number;
  kills: number[];
  createdTime: string;
  updatedTime: string;
}

export interface LeaderboardScoring {
  mode: GameMode;
  placementPoints: number[];
  killPoint: number;
  booyahBonus: number;
  penalty: number;
  tiebreakers: LeaderboardTiebreaker[];
  updatedTime: string;
  updatedBy: string;
}

export interface LeaderboardModeData {
  mode: GameMode;
  entries: LeaderboardEntry[];
  matches: LeaderboardMatch[];
  results: LeaderboardResult[];
  scoring: LeaderboardScoring;
}

export interface LeaderboardRawData {
  tournamentName: string;
  organizerName: string;
  modes: Record<GameMode, LeaderboardModeData>;
}

export interface AvailableLeaderboardTeam {
  registrationId: string;
  entryName: string;
  players: string[];
  leaderName: string;
}

export interface LeaderboardHistoryRecord {
  historyId: string;
  mode: GameMode;
  entityType: string;
  entityId: string;
  action: string;
  manager: string;
  oldValues: string;
  newValues: string;
  timestamp: string;
}

export interface ManagerLeaderboardData extends LeaderboardRawData {
  manager: { email: string; role: string };
  daysByMode: Record<GameMode, number[]>;
  availableTeams: Record<GameMode, AvailableLeaderboardTeam[]>;
  history: LeaderboardHistoryRecord[];
}

export interface LeaderboardMutationResult {
  leaderboard: ManagerLeaderboardData;
  entry?: LeaderboardEntry;
  match?: LeaderboardMatch;
  message?: string;
}

export interface PublicLeaderboardStanding {
  rank: number;
  entryId: string;
  entryName: string;
  players: string[];
  totalPoints: number;
  totalKills: number;
  booyahs: number;
  matchesPlayed: number;
}

export interface PublicLeaderboardFragger {
  rank: number;
  entryId: string;
  entryName: string;
  playerName: string;
  kills: number;
  matchesPlayed: number;
}

export interface PublicLeaderboardMatchResult {
  entryId: string;
  entryName: string;
  placement: number;
  kills: number[];
  totalKills: number;
  points: number;
}

export interface PublicLeaderboardMatch {
  matchId: string;
  matchNumber: number;
  day: number;
  label: string;
  mapName: LeaderboardMap;
  winner: PublicLeaderboardMatchResult | null;
  totalKills: number;
  results: PublicLeaderboardMatchResult[];
}

export interface PublicLeaderboardMode {
  mode: GameMode;
  hasPublishedMatches: boolean;
  publishedMatchCount: number;
  standings: PublicLeaderboardStanding[];
  topFraggers: PublicLeaderboardFragger[];
  matches: PublicLeaderboardMatch[];
  scoring: LeaderboardScoring;
  lastUpdated: string;
}

export interface PublicLeaderboardSnapshot {
  tournamentName: string;
  organizerName: string;
  generatedAt: string;
  modes: Record<GameMode, PublicLeaderboardMode>;
}
