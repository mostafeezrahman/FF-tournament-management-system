'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock3,
  Crown,
  Eye,
  EyeOff,
  Flame,
  History,
  Loader2,
  MapPin,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Skull,
  Swords,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  buildPublicLeaderboard,
  buildPublishedRawFromManager,
  calculateResultPoints,
  getPlayerCount,
  normalizeMatchDay,
  normalizeScoring,
  sortMatches,
} from '@/lib/leaderboard';
import {
  LEADERBOARD_MAPS,
  LEADERBOARD_MODES,
  type GameMode,
  type LeaderboardEntry,
  type LeaderboardMap,
  type LeaderboardMatch,
  type LeaderboardMutationResult,
  type LeaderboardResult,
  type LeaderboardScoring,
  type ManagerLeaderboardData,
  type PublicLeaderboardSnapshot,
} from '@/lib/leaderboardTypes';

type DraftResult = { placement: string; kills: string[] };
type DraftResults = Record<string, DraftResult>;

type ScoringForm = {
  placementPoints: string[];
  killPoint: string;
  booyahBonus: string;
  penalty: string;
};

type ToastMessage = {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
};

type JsonResponse = {
  ok: boolean;
  error?: string;
  data?: unknown;
};

interface LeaderboardManagerProps {
  isActive: boolean;
  enabledModes: GameMode[];
}

const MODE_LABEL: Record<GameMode, string> = {
  SOLO: 'Solo',
  DUO: 'Duo',
  SQUAD: 'Squad',
};

const ACTION_LABELS: Record<string, string> = {
  PUBLISH_MATCH: 'Published match',
  UNPUBLISH_MATCH: 'Unpublished match',
  UPDATE_PUBLISHED_MATCH: 'Edited published match',
  DELETE_PUBLISHED_MATCH: 'Deleted published match',
  DELETE_DAY: 'Deleted tournament day',
  UPDATE_SCORING: 'Updated scoring rules',
};

function normalizedEntryName(name: string): string {
  return name.trim().toLowerCase();
}

function finiteNumber(value: string): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function nonNegativeInteger(value: string): number {
  return Math.max(0, Math.min(999, Math.floor(finiteNumber(value))));
}

function resultsSignature(results: readonly LeaderboardResult[]): string {
  return JSON.stringify(
    results
      .map((result) => [
        result.entryId,
        result.placement,
        (Array.isArray(result.kills) ? result.kills : []).map((kills) =>
          Math.max(0, Math.floor(kills))
        ),
      ])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
  );
}

function draftSignature(draft: DraftResults): string {
  return JSON.stringify(
    Object.entries(draft)
      .map(([entryId, result]) => [
        entryId,
        result.placement === ''
          ? null
          : Math.max(0, Math.floor(finiteNumber(result.placement))),
        result.kills.map((kills) => nonNegativeInteger(kills)),
      ])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
  );
}

function scoringToForm(scoring: LeaderboardScoring): ScoringForm {
  return {
    placementPoints: scoring.placementPoints.map((points) => String(points)),
    killPoint: String(scoring.killPoint),
    booyahBonus: String(scoring.booyahBonus),
    penalty: String(scoring.penalty),
  };
}

function scoringFormSignature(form: ScoringForm): string {
  return JSON.stringify({
    placementPoints: form.placementPoints.map(
      (points) => Math.round(finiteNumber(points) * 100) / 100
    ),
    killPoint: Math.round(finiteNumber(form.killPoint) * 100) / 100,
    booyahBonus: Math.round(finiteNumber(form.booyahBonus) * 100) / 100,
    penalty: Math.round(finiteNumber(form.penalty) * 100) / 100,
  });
}

function scoringSignature(scoring: LeaderboardScoring): string {
  return JSON.stringify({
    placementPoints: scoring.placementPoints.map(
      (points) => Math.round(points * 100) / 100
    ),
    killPoint: Math.round(scoring.killPoint * 100) / 100,
    booyahBonus: Math.round(scoring.booyahBonus * 100) / 100,
    penalty: Math.round(scoring.penalty * 100) / 100,
  });
}

function formatTimestamp(value: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function formatClock(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

function readJson(payload: unknown): JsonResponse | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const record = payload as Record<string, unknown>;
  return {
    ok: record.ok === true,
    ...(typeof record.error === 'string' ? { error: record.error } : {}),
    ...(record.data !== undefined ? { data: record.data } : {}),
  };
}

export function LeaderboardManager({ isActive, enabledModes }: LeaderboardManagerProps) {
  const router = useRouter();
  const [data, setData] = useState<ManagerLeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<GameMode>(enabledModes[0] ?? 'SOLO');
  const [activeDay, setActiveDay] = useState(1);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [matchDay, setMatchDay] = useState(1);
  const [previewDay, setPreviewDay] = useState<number | 'ALL'>(1);
  const [mapName, setMapName] = useState<LeaderboardMap>('Bermuda');
  const [draftResults, setDraftResults] = useState<DraftResults>({});
  const [scoringForm, setScoringForm] = useState<ScoringForm | null>(null);
  const [entryPanelOpen, setEntryPanelOpen] = useState(false);
  const [entryToAdd, setEntryToAdd] = useState('');
  const [teamToAdd, setTeamToAdd] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualPlayers, setManualPlayers] = useState<string[]>(['', '', '', '']);
  const [resultQuery, setResultQuery] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleteDayConfirm, setDeleteDayConfirm] = useState<number | null>(null);
  const [removeEntryConfirm, setRemoveEntryConfirm] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const wasActive = useRef(isActive);

  const modeData = data?.modes[mode] ?? null;
  const allMatches = useMemo(() => sortMatches(modeData?.matches ?? []), [modeData]);
  const dayNumbers = useMemo(
    () => data?.daysByMode?.[mode] ?? [],
    [data, mode]
  );
  const dayMatches = useMemo(
    () => allMatches.filter((match) => normalizeMatchDay(match.day) === activeDay),
    [activeDay, allMatches]
  );
  const canDeleteDay = dayNumbers.includes(activeDay);
  const selectedMatch =
    dayMatches.find((match) => match.matchId === selectedMatchId) ?? dayMatches[0] ?? null;
  const serverResults = useMemo(
    () =>
      modeData && selectedMatch
        ? modeData.results.filter((result) => result.matchId === selectedMatch.matchId)
        : [],
    [modeData, selectedMatch]
  );
  const entries = useMemo(() => modeData?.entries ?? [], [modeData]);
  const manualNameIsDuplicate = entries.some(
    (entry) => normalizedEntryName(entry.entryName) === normalizedEntryName(manualName)
  );
  const scoring = modeData?.scoring ?? null;
  const playerCount = getPlayerCount(mode);
  const visibleManualPlayers = manualPlayers.slice(0, playerCount);

  const visibleDraftResults = useMemo(() => {
    const query = resultQuery.trim().toLowerCase();
    if (!query) return Object.entries(draftResults);
    return Object.entries(draftResults).filter(([entryId]) => {
      const entry = entries.find((item) => item.entryId === entryId);
      if (!entry) return false;
      return (
        entry.entryName.toLowerCase().includes(query) ||
        entry.players.some((player) => player.toLowerCase().includes(query))
      );
    });
  }, [draftResults, entries, resultQuery]);

  const effectiveScoring = useMemo(() => {
    if (!scoring) return null;
    if (!scoringForm) return scoring;
    return normalizeScoring(
      {
        ...scoring,
        placementPoints: scoringForm.placementPoints.map(
          (value) => Math.max(0, Math.round(finiteNumber(value) * 100) / 100)
        ),
        killPoint: Math.max(0, finiteNumber(scoringForm.killPoint)),
        booyahBonus: Math.max(0, finiteNumber(scoringForm.booyahBonus)),
        penalty: Math.max(0, finiteNumber(scoringForm.penalty)),
      },
      mode
    );
  }, [mode, scoring, scoringForm]);

  const matchDirty = useMemo(() => {
    if (!selectedMatch) return false;
    if (mapName !== selectedMatch.mapName) return true;
    if (matchDay !== normalizeMatchDay(selectedMatch.day)) return true;
    return draftSignature(draftResults) !== resultsSignature(serverResults);
  }, [draftResults, mapName, matchDay, selectedMatch, serverResults]);

  const scoringDirty = useMemo(() => {
    if (!scoring || !scoringForm) return false;
    return scoringFormSignature(scoringForm) !== scoringSignature(scoring);
  }, [scoring, scoringForm]);

  const dirty = matchDirty || scoringDirty;

  const duplicatePlacements = useMemo(() => {
    const counts = new Map<string, number>();
    Object.values(draftResults).forEach((result) => {
      if (result.placement === '') return;
      counts.set(result.placement, (counts.get(result.placement) ?? 0) + 1);
    });
    return [...counts.entries()]
      .filter(([, count]) => count > 1)
      .map(([placement]) => Number(placement))
      .sort((a, b) => a - b);
  }, [draftResults]);

  const draftCount = Object.keys(draftResults).length;
  const invalidPlacements = useMemo(
    () =>
      Object.values(draftResults).filter((result) => {
        if (result.placement === '') return true;
        const placement = Number(result.placement);
        return !Number.isInteger(placement) || placement < 1 || placement > draftCount;
      }).length,
    [draftCount, draftResults]
  );

  const liveMatchPoints = useMemo(() => {
    if (!effectiveScoring) return 0;
    return Object.values(draftResults).reduce((total, result) => {
      const placement = Math.floor(finiteNumber(result.placement));
      if (placement < 1) return total;
      return (
        total +
        calculateResultPoints(
          placement,
          result.kills.map((kills) => nonNegativeInteger(kills)),
          effectiveScoring
        )
      );
    }, 0);
  }, [draftResults, effectiveScoring]);

  const addableEntries = useMemo(
    () => entries.filter((entry) => !draftResults[entry.entryId]),
    [entries, draftResults]
  );

  const availableTeams = data?.availableTeams[mode] ?? [];
  const selectedTeam = availableTeams.find((team) => team.registrationId === teamToAdd);
  const approvedTeamNameIsDuplicate = Boolean(
    selectedTeam &&
      entries.some(
        (entry) =>
          normalizedEntryName(entry.entryName) === normalizedEntryName(selectedTeam.entryName)
      )
  );

  const usedEntryIds = useMemo(
    () => new Set((modeData?.results ?? []).map((result) => result.entryId)),
    [modeData]
  );

  const visibleHistory = useMemo(
    () => (data?.history ?? []).filter((record) => record.mode === mode).slice(0, 10),
    [data, mode]
  );

  const previewSnapshot = useMemo<PublicLeaderboardSnapshot | null>(() => {
    if (!data) return null;
    const currentMode = data.modes[mode];
    const previewMatches =
      previewDay === 'ALL'
        ? currentMode.matches
        : currentMode.matches.filter(
            (match) => normalizeMatchDay(match.day) === previewDay
          );
    const previewResults = [...currentMode.results];

    if (selectedMatch && selectedMatch.status === 'PUBLISHED') {
      const now = new Date().toISOString();
      const draftRows: LeaderboardResult[] = Object.entries(draftResults)
        .map(([entryId, result]) => {
          const placement = Math.floor(finiteNumber(result.placement));
          if (placement < 1) return null;
          return {
            resultId: `preview-${entryId}`,
            matchId: selectedMatch.matchId,
            mode,
            entryId,
            placement,
            kills: result.kills.map((kills) => nonNegativeInteger(kills)),
            createdTime: now,
            updatedTime: now,
          };
        })
        .filter((result): result is LeaderboardResult => result !== null);

      for (let index = previewResults.length - 1; index >= 0; index -= 1) {
        if (previewResults[index].matchId === selectedMatch.matchId) previewResults.splice(index, 1);
      }
      previewResults.push(...draftRows);
    }

    const previewData: ManagerLeaderboardData = {
      ...data,
      modes: {
        ...data.modes,
        [mode]: {
          ...currentMode,
          scoring: effectiveScoring ?? currentMode.scoring,
          matches: previewMatches.map((match) =>
            selectedMatch &&
            match.matchId === selectedMatch.matchId &&
            selectedMatch.status === 'PUBLISHED'
              ? { ...match, mapName, day: matchDay }
              : match
          ),
          results: previewResults,
        },
      },
    };

    return buildPublicLeaderboard(buildPublishedRawFromManager(previewData));
  }, [data, draftResults, effectiveScoring, mapName, matchDay, mode, previewDay, selectedMatch]);

  const previewModeData = previewSnapshot?.modes[mode] ?? null;
  const previewStandings = previewModeData?.standings ?? [];
  const previewMaxPoints = previewStandings[0]?.totalPoints ?? 0;
  const previewPublishedCount = previewModeData?.publishedMatchCount ?? 0;
  const previewUpdated = formatClock(previewModeData?.lastUpdated);

  const bestSingleMatchKills = useMemo(() => {
    let bestName = '';
    let bestKills = 0;
    for (const match of previewModeData?.matches ?? []) {
      for (const result of match.results) {
        if (result.totalKills > bestKills) {
          bestName = result.entryName;
          bestKills = result.totalKills;
        }
      }
    }
    return bestKills > 0 ? { entryName: bestName, kills: bestKills } : null;
  }, [previewModeData]);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    setToast({ id: Date.now(), type, message });
    if (toastTimer.current !== null) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => setToast(null), 4_500);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    []
  );

  useEffect(() => {
    if (!deleteConfirm) return;
    const timer = window.setTimeout(() => setDeleteConfirm(null), 3_000);
    return () => window.clearTimeout(timer);
  }, [deleteConfirm]);

  useEffect(() => {
    if (deleteDayConfirm === null) return;
    const timer = window.setTimeout(() => setDeleteDayConfirm(null), 3_000);
    return () => window.clearTimeout(timer);
  }, [deleteDayConfirm]);

  useEffect(() => {
    if (!removeEntryConfirm) return;
    const timer = window.setTimeout(() => setRemoveEntryConfirm(null), 3_000);
    return () => window.clearTimeout(timer);
  }, [removeEntryConfirm]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const hydrateMatch = useCallback((payload: ManagerLeaderboardData, match: LeaderboardMatch) => {
    const next: DraftResults = {};
    payload.modes[match.mode].results.forEach((result) => {
      if (result.matchId !== match.matchId) return;
      next[result.entryId] = {
        placement: String(result.placement),
        kills: Array.from({ length: getPlayerCount(match.mode) }, (_, index) =>
          String(result.kills[index] ?? 0)
        ),
      };
    });
    setMapName(match.mapName);
    setMatchDay(normalizeMatchDay(match.day));
    setDraftResults(next);
    setEntryToAdd('');
    setDeleteConfirm(null);
  }, []);

  const hydrateScoring = useCallback(
    (nextMode: GameMode, payload: ManagerLeaderboardData) => {
      const nextScoring = normalizeScoring(payload.modes[nextMode].scoring, nextMode);
      setScoringForm(scoringToForm(nextScoring));
    },
    []
  );

  const resetNewEntryForm = useCallback((nextMode: GameMode) => {
    setEntryToAdd('');
    setTeamToAdd('');
    setManualName('');
    setManualPlayers(Array.from({ length: getPlayerCount(nextMode) }, () => ''));
  }, []);

  const request = useCallback(
    async (url: string, body?: Record<string, unknown>): Promise<JsonResponse | null> => {
      try {
        const response = await fetch(
          url,
          body
            ? {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              }
            : { cache: 'no-store' }
        );

        if (response.status === 401) {
          router.replace('/manager/login');
          return null;
        }

        const payload: unknown = await response.json().catch(() => null);
        const parsed = readJson(payload);
        if (!parsed) {
          return { ok: false, error: 'The server returned an unreadable response.' };
        }
        return parsed;
      } catch {
        return { ok: false, error: 'Network error. Check your connection and try again.' };
      }
    },
    [router]
  );

  const refreshAvailableTeams = useCallback(async () => {
    const result = await request('/api/manager/leaderboard');
    if (!result) return;
    if (!result.ok || !result.data) {
      showToast(result.error || 'Unable to refresh approved teams.', 'error');
      return;
    }

    const latest = result.data as ManagerLeaderboardData;
    setData((current) =>
      current ? { ...current, availableTeams: latest.availableTeams } : latest
    );
  }, [request, showToast]);

  useEffect(() => {
    if (!isActive) {
      wasActive.current = false;
      return;
    }
    if (wasActive.current) return;
    wasActive.current = true;
    void refreshAvailableTeams();
  }, [isActive, refreshAvailableTeams]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await request('/api/manager/leaderboard');
        if (cancelled) return;
        if (!result) return;
        if (!result.ok || !result.data) {
          setLoadError(result.error || 'Unable to load the leaderboard workspace.');
          return;
        }

        const payload = result.data as ManagerLeaderboardData;
        const initialMode = enabledModes[0] ?? 'SOLO';
        const firstMatch = sortMatches(payload.modes[initialMode].matches)[0] ?? null;
        const initialDay = firstMatch
          ? normalizeMatchDay(firstMatch.day)
          : payload.daysByMode?.[initialMode]?.[0] ?? 1;
        setData(payload);
        setMode(initialMode);
        setActiveDay(initialDay);
        setPreviewDay(initialDay);
        setSelectedMatchId(firstMatch?.matchId ?? null);
        setManualPlayers(Array.from({ length: getPlayerCount(initialMode) }, () => ''));
        if (firstMatch) hydrateMatch(payload, firstMatch);
        else {
          setMatchDay(initialDay);
          setDraftResults({});
          setMapName('Bermuda');
        }
        hydrateScoring(initialMode, payload);
      } catch {
        if (!cancelled) setLoadError('Unable to load the leaderboard workspace.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [enabledModes, hydrateMatch, hydrateScoring, request]);

  const switchMode = (nextMode: GameMode) => {
    if (nextMode === mode || !data || !enabledModes.includes(nextMode)) return;
    if (dirty) {
      showToast('Save or discard your unsaved changes before switching modes.', 'error');
      return;
    }
    const nextData = data.modes[nextMode];
    const firstMatch = sortMatches(nextData.matches)[0] ?? null;
    const nextDay = firstMatch
      ? normalizeMatchDay(firstMatch.day)
      : data.daysByMode?.[nextMode]?.[0] ?? 1;
    setMode(nextMode);
    setActiveDay(nextDay);
    setPreviewDay(nextDay);
    setSelectedMatchId(firstMatch?.matchId ?? null);
    setEntryPanelOpen(false);
    setDeleteConfirm(null);
    setRemoveEntryConfirm(null);
    setResultQuery('');
    resetNewEntryForm(nextMode);
    if (firstMatch) hydrateMatch(data, firstMatch);
    else {
      setMatchDay(nextDay);
      setDraftResults({});
      setMapName('Bermuda');
    }
    hydrateScoring(nextMode, data);
  };

  const switchDay = (nextDay: number) => {
    if (!data || nextDay === activeDay) return;
    if (matchDirty) {
      showToast('Save or discard the current match edits before switching days.', 'error');
      return;
    }
    const firstMatch =
      sortMatches(data.modes[mode].matches).find(
        (match) => normalizeMatchDay(match.day) === nextDay
      ) ?? null;
    setActiveDay(nextDay);
    setPreviewDay(nextDay);
    setSelectedMatchId(firstMatch?.matchId ?? null);
    setEntryPanelOpen(false);
    setDeleteConfirm(null);
    setRemoveEntryConfirm(null);
    setResultQuery('');
    if (firstMatch) hydrateMatch(data, firstMatch);
    else {
      setMatchDay(nextDay);
      setDraftResults({});
      setMapName('Bermuda');
    }
  };

  const switchMatch = (match: LeaderboardMatch) => {
    if (!data || match.matchId === selectedMatch?.matchId) return;
    if (matchDirty) {
      showToast('Save or discard the current match edits before switching matches.', 'error');
      return;
    }
    setSelectedMatchId(match.matchId);
    setEntryPanelOpen(false);
    setRemoveEntryConfirm(null);
    setResultQuery('');
    hydrateMatch(data, match);
  };

  const discardMatchEdits = () => {
    if (!data || !selectedMatch) return;
    hydrateMatch(data, selectedMatch);
    showToast('Match edits discarded.', 'info');
  };

  const discardScoringEdits = () => {
    if (!data) return;
    hydrateScoring(mode, data);
    showToast('Scoring edits discarded.', 'info');
  };

  const refreshFromSheet = async () => {
    if (dirty) {
      showToast('Save or discard unsaved edits before reloading from the sheet.', 'error');
      return;
    }
    setBusy('refresh');
    try {
      const result = await request('/api/manager/leaderboard');
      if (!result) return;
      if (!result.ok || !result.data) {
        showToast(result.error || 'Unable to reload the leaderboard.', 'error');
        return;
      }
      const payload = result.data as ManagerLeaderboardData;
      const refreshedMatches = sortMatches(payload.modes[mode].matches);
      const target =
        refreshedMatches.find(
          (match) =>
            match.matchId === selectedMatchId && normalizeMatchDay(match.day) === activeDay
        ) ??
        refreshedMatches.find((match) => normalizeMatchDay(match.day) === activeDay) ??
        refreshedMatches[0] ??
        null;
      const targetDay = target
        ? normalizeMatchDay(target.day)
        : payload.daysByMode?.[mode]?.includes(activeDay)
          ? activeDay
          : payload.daysByMode?.[mode]?.[0] ?? 1;
      setData(payload);
      setActiveDay(targetDay);
      setPreviewDay(targetDay);
      setSelectedMatchId(target?.matchId ?? null);
      resetNewEntryForm(mode);
      if (target) hydrateMatch(payload, target);
      else {
        setMatchDay(targetDay);
        setDraftResults({});
        setMapName('Bermuda');
      }
      hydrateScoring(mode, payload);
      setLoadError(null);
      showToast('Leaderboard reloaded from Google Sheets.', 'info');
    } finally {
      setBusy(null);
    }
  };

  const validateMatchDraft = (publishing: boolean): boolean => {
    if (!selectedMatch) return false;
    const rows = Object.values(draftResults);

    if (rows.length === 0 && (publishing || selectedMatch.status === 'PUBLISHED')) {
      showToast(
        publishing
          ? 'Add at least one entry result before publishing this match.'
          : 'A published match needs at least one result. Unpublish it first.',
        'error'
      );
      return false;
    }
    if (rows.some((result) => result.placement === '')) {
      showToast('Choose a placement for every entry before saving.', 'error');
      return false;
    }
    if (invalidPlacements > 0) {
      showToast(`Placements must be between 1 and ${draftCount}.`, 'error');
      return false;
    }
    if ((publishing || selectedMatch.status === 'PUBLISHED') && duplicatePlacements.length > 0) {
      showToast('Fix duplicate placements before saving or publishing this match.', 'error');
      return false;
    }
    return true;
  };

  const persistMatch = async (): Promise<LeaderboardMutationResult | null> => {
    if (!data || !selectedMatch) return null;
    if (!validateMatchDraft(false)) return null;

    setBusy('match');
    try {
      const result = await request('/api/manager/leaderboard/match', {
        matchId: selectedMatch.matchId,
        mapName,
        day: matchDay,
        results: Object.entries(draftResults).map(([entryId, row]) => ({
          entryId,
          placement: Number(row.placement),
          kills: row.kills.map((kills) => nonNegativeInteger(kills)),
        })),
      });
      if (!result) return null;
      if (!result.ok) {
        showToast(result.error || 'Unable to save the match.', 'error');
        return null;
      }

      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return null;
      }
      const next = mutation.leaderboard;
      const nextMatch =
        mutation.match ??
        next.modes[mode].matches.find((match) => match.matchId === selectedMatch.matchId) ??
        next.modes[mode].matches[0] ??
        null;
      setData(next);
      if (nextMatch) {
        const nextDay = normalizeMatchDay(nextMatch.day);
        setActiveDay(nextDay);
        setPreviewDay(nextDay);
        setSelectedMatchId(nextMatch.matchId);
        hydrateMatch(next, nextMatch);
      } else {
        setSelectedMatchId(null);
      }
      return mutation;
    } finally {
      setBusy(null);
    }
  };

  const saveMatch = async () => {
    const mutation = await persistMatch();
    if (mutation) showToast(mutation.message || 'Match saved.');
  };

  const createMatch = async (targetDay = activeDay) => {
    if (!data) return;
    if (!dayNumbers.includes(targetDay)) {
      showToast('Add a tournament day before creating a match.', 'error');
      return;
    }
    if (matchDirty) {
      showToast('Save or discard the current match edits before adding another match.', 'error');
      return;
    }

    setBusy('create');
    try {
      const result = await request('/api/manager/leaderboard/match', {
        mode,
        mapName: 'Bermuda',
        day: targetDay,
      });
      if (!result) return;
      if (!result.ok) {
        showToast(result.error || 'Unable to create a match.', 'error');
        return;
      }

      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return;
      }
      const next = mutation.leaderboard;
      const created =
        mutation.match ??
        next.modes[mode].matches[next.modes[mode].matches.length - 1] ??
        null;
      const createdDay = created ? normalizeMatchDay(created.day) : targetDay;
      setData(next);
      setActiveDay(createdDay);
      setPreviewDay(createdDay);
      setSelectedMatchId(created?.matchId ?? null);
      if (created) hydrateMatch(next, created);
      else setMatchDay(createdDay);
      setEntryPanelOpen(false);
      showToast(mutation.message || 'Match created as a draft.');
    } finally {
      setBusy(null);
    }
  };

  const applyStatusMutation = (
    mutation: LeaderboardMutationResult,
    fallbackMessage: string
  ) => {
    const next = mutation.leaderboard;
    const nextMatch =
      mutation.match ??
      next.modes[mode].matches.find((match) => match.matchId === selectedMatch?.matchId) ??
      null;
    setData(next);
    if (nextMatch) {
      const nextDay = normalizeMatchDay(nextMatch.day);
      setActiveDay(nextDay);
      setPreviewDay(nextDay);
      setSelectedMatchId(nextMatch.matchId);
      hydrateMatch(next, nextMatch);
    }
    showToast(mutation.message || fallbackMessage);
  };

  const togglePublish = async () => {
    if (!selectedMatch) return;

    if (selectedMatch.status === 'PUBLISHED') {
      if (matchDirty) {
        showToast('Save or discard match edits before unpublishing this match.', 'error');
        return;
      }
      setBusy('status');
      try {
        const result = await request('/api/manager/leaderboard/status', {
          matchId: selectedMatch.matchId,
          status: 'DRAFT',
        });
        if (!result) return;
        if (!result.ok) {
          showToast(result.error || 'Unable to unpublish the match.', 'error');
          return;
        }
        const mutation = result.data as LeaderboardMutationResult | undefined;
        if (!mutation?.leaderboard) {
          showToast('The server returned an unexpected response.', 'error');
          return;
        }
        applyStatusMutation(mutation, 'Match unpublished.');
      } finally {
        setBusy(null);
      }
      return;
    }

    if (!validateMatchDraft(true)) return;

    if (matchDirty) {
      const saved = await persistMatch();
      if (!saved) return;
    }

    setBusy('publish');
    try {
      const result = await request('/api/manager/leaderboard/status', {
        matchId: selectedMatch.matchId,
        status: 'PUBLISHED',
      });
      if (!result) return;
      if (!result.ok) {
        showToast(result.error || 'Unable to publish the match.', 'error');
        return;
      }
      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return;
      }
      applyStatusMutation(mutation, 'Match published.');
    } finally {
      setBusy(null);
    }
  };

  const deleteMatch = async () => {
    if (!selectedMatch || !modeData) return;
    if (modeData.matches.length <= 1) {
      showToast('A mode must keep at least one match.', 'error');
      return;
    }
    if (deleteConfirm !== selectedMatch.matchId) {
      setDeleteConfirm(selectedMatch.matchId);
      return;
    }

    setDeleteConfirm(null);
    setBusy('delete');
    try {
      const result = await request('/api/manager/leaderboard/delete-match', {
        matchId: selectedMatch.matchId,
      });
      if (!result) return;
      if (!result.ok) {
        showToast(result.error || 'Unable to delete the match.', 'error');
        return;
      }

      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return;
      }
      const next = mutation.leaderboard;
      const remainingMatches = sortMatches(next.modes[mode].matches);
      const target =
        remainingMatches.find((match) => normalizeMatchDay(match.day) === activeDay) ??
        remainingMatches[0] ??
        null;
      const targetDay = target ? normalizeMatchDay(target.day) : activeDay;
      setData(next);
      setActiveDay(targetDay);
      setPreviewDay(targetDay);
      setSelectedMatchId(target?.matchId ?? null);
      setEntryPanelOpen(false);
      if (target) hydrateMatch(next, target);
      else {
        setMatchDay(targetDay);
        setDraftResults({});
        setMapName('Bermuda');
      }
      showToast(mutation.message || 'Match deleted and remaining matches renumbered.');
    } finally {
      setBusy(null);
    }
  };

  const addDay = async () => {
    if (!data) return;
    if (matchDirty) {
      showToast('Save or discard the current match edits before adding a day.', 'error');
      return;
    }
    if ((dayNumbers[dayNumbers.length - 1] ?? 0) >= 99) {
      showToast('The maximum tournament day limit is 99.', 'error');
      return;
    }

    setBusy('add-day');
    try {
      const result = await request('/api/manager/leaderboard/day', {
        operation: 'add',
        mode,
      });
      if (!result) return;
      if (!result.ok) {
        showToast(result.error || 'Unable to add a day.', 'error');
        return;
      }

      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return;
      }
      const newDays = mutation.leaderboard.daysByMode[mode];
      const newDay = newDays[newDays.length - 1] ?? 1;
      setData(mutation.leaderboard);
      setActiveDay(newDay);
      setPreviewDay(newDay);
      setSelectedMatchId(null);
      setMatchDay(newDay);
      setDraftResults({});
      setMapName('Bermuda');
      setEntryPanelOpen(false);
      showToast(mutation.message || `Day ${newDay} added.`);
    } finally {
      setBusy(null);
    }
  };

  const deleteDay = async () => {
    if (!data || !canDeleteDay) return;
    const deletingDay = activeDay;
    if (matchDirty) {
      showToast('Save or discard the current match edits before deleting a day.', 'error');
      return;
    }
    if (deleteDayConfirm !== activeDay) {
      setDeleteDayConfirm(activeDay);
      return;
    }

    setDeleteDayConfirm(null);
    setBusy('delete-day');
    try {
      const result = await request('/api/manager/leaderboard/day', {
        operation: 'delete',
        mode,
        day: deletingDay,
      });
      if (!result) return;
      if (!result.ok) {
        showToast(result.error || `Unable to delete Day ${deletingDay}.`, 'error');
        return;
      }

      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return;
      }
      const next = mutation.leaderboard;
      const remainingDays = next.daysByMode[mode];
      const targetDay = remainingDays.includes(deletingDay)
        ? deletingDay
        : remainingDays[remainingDays.length - 1] ?? 1;
      const target =
        sortMatches(next.modes[mode].matches).find(
          (match) => normalizeMatchDay(match.day) === targetDay
        ) ?? null;
      setData(next);
      setActiveDay(targetDay);
      setPreviewDay(targetDay);
      setSelectedMatchId(target?.matchId ?? null);
      setEntryPanelOpen(false);
      if (target) hydrateMatch(next, target);
      else {
        setMatchDay(targetDay);
        setDraftResults({});
        setMapName('Bermuda');
      }
      showToast(mutation.message || `Day ${deletingDay} deleted.`);
    } finally {
      setBusy(null);
    }
  };

  const saveScoring = async () => {
    if (!data || !scoringForm) return;

    const placementPoints = scoringForm.placementPoints.map((value) => Number(value));
    if (
      placementPoints.length === 0 ||
      scoringForm.placementPoints.some((value) => value.trim() === '') ||
      placementPoints.some((value) => !Number.isFinite(value) || value < 0)
    ) {
      showToast('Every placement point value must be a non-negative number.', 'error');
      return;
    }
    const numericFields: Array<[string, string]> = [
      ['Kill point', scoringForm.killPoint],
      ['BOOYAH bonus', scoringForm.booyahBonus],
      ['Penalty', scoringForm.penalty],
    ];
    for (const [label, value] of numericFields) {
      const number = Number(value);
      if (value.trim() === '' || !Number.isFinite(number) || number < 0) {
        showToast(`${label} must be a non-negative number.`, 'error');
        return;
      }
    }

    setBusy('scoring');
    try {
      const result = await request('/api/manager/leaderboard/scoring', {
        mode,
        placementPoints,
        killPoint: Number(scoringForm.killPoint),
        booyahBonus: Number(scoringForm.booyahBonus),
        penalty: Number(scoringForm.penalty),
        tiebreakers: scoring?.tiebreakers,
      });
      if (!result) return;
      if (!result.ok) {
        showToast(result.error || 'Unable to save scoring rules.', 'error');
        return;
      }

      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return;
      }
      setData(mutation.leaderboard);
      hydrateScoring(mode, mutation.leaderboard);
      showToast(mutation.message || 'Scoring rules saved.');
    } finally {
      setBusy(null);
    }
  };

  const applyEntryMutation = (mutation: LeaderboardMutationResult, fallbackMessage: string) => {
    setData(mutation.leaderboard);
    showToast(mutation.message || fallbackMessage);
  };

  const addApprovedTeam = async () => {
    if (!teamToAdd) {
      showToast('Choose an approved team to add.', 'error');
      return;
    }
    if (approvedTeamNameIsDuplicate) {
      showToast('A team with this name already exists in this mode.', 'error');
      return;
    }
    setBusy('entry');
    try {
      const result = await request('/api/manager/leaderboard/entry/add', {
        mode,
        registrationId: teamToAdd,
      });
      if (!result) return;
      if (!result.ok) {
        showToast(result.error || 'Unable to add the team.', 'error');
        return;
      }
      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return;
      }
      applyEntryMutation(mutation, 'Team added to the roster.');
      setTeamToAdd('');
    } finally {
      setBusy(null);
    }
  };

  const addManualEntry = async () => {
    const name = manualName.trim();
    if (name.length < 2) {
      showToast('Manual entry name must be at least 2 characters.', 'error');
      return;
    }
    if (manualNameIsDuplicate) {
      showToast('A team with this name already exists in this mode.', 'error');
      return;
    }
    const players = visibleManualPlayers.map((player) => player.trim());
    if (players.some(Boolean) && !players.every(Boolean)) {
      showToast('Fill every player name or leave them all blank.', 'error');
      return;
    }

    setBusy('entry');
    try {
      const body: Record<string, unknown> = { mode, name };
      if (players.every(Boolean)) body.players = players;
      const result = await request('/api/manager/leaderboard/entry/add', body);
      if (!result) return;
      if (!result.ok) {
        showToast(result.error || 'Unable to add the manual entry.', 'error');
        return;
      }
      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return;
      }
      applyEntryMutation(mutation, 'Manual entry added.');
      setManualName('');
      setManualPlayers(Array.from({ length: playerCount }, () => ''));
    } finally {
      setBusy(null);
    }
  };

  const removeEntry = async (entry: LeaderboardEntry) => {
    if (removeEntryConfirm !== entry.entryId) {
      setRemoveEntryConfirm(entry.entryId);
      return;
    }
    setRemoveEntryConfirm(null);
    setBusy('entry');
    try {
      const result = await request('/api/manager/leaderboard/entry/remove', {
        entryId: entry.entryId,
      });
      if (!result) return;
      if (!result.ok) {
        showToast(result.error || 'Unable to remove this entry.', 'error');
        return;
      }
      const mutation = result.data as LeaderboardMutationResult | undefined;
      if (!mutation?.leaderboard) {
        showToast('The server returned an unexpected response.', 'error');
        return;
      }
      setData(mutation.leaderboard);
      if (draftResults[entry.entryId]) {
        setDraftResults((current) => {
          const next = { ...current };
          delete next[entry.entryId];
          return next;
        });
      }
      showToast(mutation.message || 'Entry removed from the roster.');
    } finally {
      setBusy(null);
    }
  };

  const addResultRow = (entryId: string) => {
    const entry = entries.find((item) => item.entryId === entryId);
    if (!entry) return;
    setDraftResults((current) => {
      if (current[entryId]) return current;
      const used = new Set(
        Object.values(current)
          .map((result) => Number(result.placement))
          .filter((placement) => Number.isInteger(placement) && placement > 0)
      );
      let placement = 1;
      while (used.has(placement)) placement += 1;
      return {
        ...current,
        [entryId]: {
          placement: String(placement),
          kills: Array.from({ length: playerCount }, () => ''),
        },
      };
    });
    setEntryToAdd('');
    setEntryPanelOpen(false);
  };

  const removeResultRow = (entryId: string) => {
    setDraftResults((current) => {
      const next: DraftResults = {};
      Object.entries(current).forEach(([id, result]) => {
        if (id !== entryId) next[id] = result;
      });
      const ordered = Object.entries(next).sort(
        (a, b) => finiteNumber(a[1].placement) - finiteNumber(b[1].placement)
      );
      return ordered.reduce<DraftResults>((accumulator, [id, result], index) => {
        accumulator[id] = { ...result, placement: String(index + 1) };
        return accumulator;
      }, {});
    });
    showToast('Result removed. Remaining placements were renumbered.', 'info');
  };

  const setPlacement = (entryId: string, placement: string) => {
    setDraftResults((current) => {
      const result = current[entryId];
      if (!result) return current;
      return { ...current, [entryId]: { ...result, placement } };
    });
  };

  const setKillValue = (entryId: string, index: number, value: string) => {
    setDraftResults((current) => {
      const result = current[entryId];
      if (!result) return current;
      const kills = [...result.kills];
      kills[index] = value.replace(/[^\d]/g, '').slice(0, 3);
      return { ...current, [entryId]: { ...result, kills } };
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-40 items-center justify-center">
        <span className="relative inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-volt-400" aria-hidden="true" />
          Loading leaderboard manager…
        </span>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="flex min-h-56 items-center justify-center px-4">
        <div className="clip-corner relative w-full max-w-md border border-volt-500/40 bg-gradient-to-b from-arena-800/95 to-[#0a0307] p-6 text-center shadow-[0_20px_60px_rgba(0,0,0,0.55)]">
          <AlertTriangle className="mx-auto h-8 w-8 text-volt-300" aria-hidden="true" />
          <h1 className="mt-3 font-display text-2xl font-bold uppercase tracking-wide text-white">
            Leaderboard unavailable
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            {loadError || 'The organizer session could not load the leaderboard.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="clip-cta inline-flex min-h-10 items-center gap-2 bg-volt-500 px-4 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-volt-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-300"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const matches = dayMatches;
  const selectedMatchPosition = selectedMatch
    ? matches.findIndex((match) => match.matchId === selectedMatch.matchId) + 1
    : 0;
  const tableScoring = effectiveScoring ?? scoring;
  const selectedStatus = selectedMatch?.status ?? 'DRAFT';

  return (
    <div className="leaderboard-manager-font text-zinc-100">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Game mode">
          {LEADERBOARD_MODES.map((item) => {
            const active = item === mode;
            const enabled = enabledModes.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => switchMode(item)}
                disabled={!enabled}
                aria-pressed={active}
                className={`clip-cta inline-flex min-h-10 items-center justify-center px-3 font-display text-xs font-bold uppercase tracking-wider transition focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-300 disabled:cursor-not-allowed disabled:opacity-35 ${
                  active
                    ? 'bg-volt-500 text-white shadow-[0_8px_24px_rgba(225,29,56,0.2)]'
                    : 'border border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/20 hover:text-white'
                }`}
              >
                {MODE_LABEL[item]}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <span className="inline-flex items-center gap-1 rounded border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-amber-200">
              <Clock3 className="h-3 w-3" aria-hidden="true" /> Unsaved changes
            </span>
          )}
          <button
            type="button"
            onClick={() => void refreshFromSheet()}
            disabled={busy !== null}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded border border-white/10 bg-white/[0.03] px-3 text-[10px] font-bold uppercase tracking-wider text-zinc-300 transition hover:border-volt-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${busy === 'refresh' ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Reload
          </button>
        </div>
      </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
          <div className="min-w-0 space-y-3">
            <section className="clip-corner border border-volt-500/35 bg-gradient-to-b from-arena-800/95 to-[#0a0307]/95 p-3 shadow-[0_18px_60px_rgba(0,0,0,0.45)] sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex min-w-0 flex-1 items-center gap-2 font-booyah text-lg uppercase tracking-[0.1em] text-white drop-shadow-[0_0_14px_rgba(225,29,56,0.3)] sm:text-xl">
                  <span className="h-5 w-1 shrink-0 -skew-x-12 bg-volt-500 shadow-[0_0_12px_rgba(225,29,56,0.8)]" aria-hidden="true" />
                  <Swords className="h-4 w-4 shrink-0 text-volt-400" aria-hidden="true" />
                  <span className="truncate">Match results</span>
                  <span className="font-display text-xs font-bold tracking-wider text-zinc-500">
                    · {mode} · Day {activeDay}
                  </span>
                  <span className="ml-1 hidden h-px min-w-5 flex-1 bg-gradient-to-r from-volt-500/50 to-transparent sm:block" aria-hidden="true" />
                </h2>
                <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                  {selectedMatch
                    ? `M${selectedMatchPosition} / ${matches.length} · Day ${activeDay} · ${liveMatchPoints} pts`
                    : `Day ${activeDay} · No match yet`}
                </span>
              </div>

              <div
                className="lm-day-strip mt-2 flex flex-wrap items-center gap-1.5 border-b border-white/5 pb-2"
                role="tablist"
                aria-label="Tournament days"
              >
                <span className="mr-1 inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  <CalendarDays className="h-3 w-3 text-volt-400" aria-hidden="true" />
                  Days
                </span>
                {dayNumbers.map((day) => {
                  const active = day === activeDay;
                  const dayMatchCount = allMatches.filter(
                    (match) => normalizeMatchDay(match.day) === day
                  ).length;
                  return (
                    <button
                      key={`day-tab-${day}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => switchDay(day)}
                      className={`clip-cta inline-flex min-h-9 shrink-0 items-center gap-1.5 px-3 font-booyah text-sm uppercase tracking-[0.14em] transition focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 ${
                        active
                          ? 'bg-volt-500 text-white shadow-[0_8px_24px_rgba(225,29,56,0.28)]'
                          : 'border border-white/10 bg-black/25 text-zinc-400 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      Day {day}
                      <span
                        className={`font-mono text-[9px] font-bold tracking-normal ${
                          active ? 'text-white/70' : 'text-zinc-600'
                        }`}
                      >
                        ({dayMatchCount})
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => void addDay()}
                  disabled={
                    busy !== null ||
                    matchDirty ||
                    (dayNumbers[dayNumbers.length - 1] ?? 0) >= 99
                  }
                  className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded border border-white/15 bg-white/[0.04] px-2.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-300 transition hover:border-volt-400/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-300"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" /> Add day
                </button>
                <button
                  type="button"
                  onClick={() => void deleteDay()}
                  disabled={busy !== null || matchDirty || !canDeleteDay}
                  title={
                    canDeleteDay
                      ? `Delete Day ${activeDay} and its matches`
                      : 'Select a day to delete'
                  }
                  className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded border px-2.5 font-mono text-[9px] font-bold uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 ${
                    deleteDayConfirm === activeDay
                      ? 'border-rose-400/60 bg-rose-500/25 text-rose-100'
                      : 'border-rose-400/20 bg-rose-400/[0.06] text-rose-300 hover:bg-rose-400/15'
                  }`}
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  {deleteDayConfirm === activeDay ? 'Sure? Click again' : 'Delete day'}
                </button>
              </div>

              <div className="lm-match-strip mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
                {matches.map((match, index) => {
                  const active = selectedMatch?.matchId === match.matchId;
                  const published = match.status === 'PUBLISHED';
                  const labelMap = active ? mapName : match.mapName;
                  return (
                    <button
                      key={match.matchId}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => switchMatch(match)}
                      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded border px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider transition focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 ${
                        active
                          ? 'border-volt-400/50 bg-volt-500/10 text-white'
                          : 'border-white/10 bg-black/25 text-zinc-500 hover:border-white/25 hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          published ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        title={published ? 'Published' : 'Draft'}
                        aria-label={published ? 'Published' : 'Draft'}
                      />
                      M{index + 1}
                      <span className="max-w-[5.5rem] truncate font-normal text-zinc-500">
                        {labelMap}
                      </span>
                      {active && matchDirty && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => void createMatch()}
                  disabled={busy !== null || matchDirty || !dayNumbers.includes(activeDay)}
                  title={
                    dayNumbers.includes(activeDay)
                      ? 'Create a match for this day'
                      : 'Add a day before creating a match'
                  }
                  className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded border border-white/15 bg-white/[0.04] px-2.5 font-display text-[11px] font-bold uppercase tracking-wider text-zinc-200 transition hover:border-volt-400/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-300"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" /> Match
                </button>
              </div>

              {selectedMatch && modeData && tableScoring ? (
                <>
                  <div className="lm-match-settings mt-1 flex flex-wrap items-end gap-2 border-t border-white/5 pt-2">
                    <label className="flex min-w-[12rem] flex-1 items-center gap-2">
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        <MapPin className="h-3 w-3 text-trophy-400/80" aria-hidden="true" />
                        Map name
                      </span>
                      <select
                        value={mapName}
                        onChange={(event) => setMapName(event.target.value as LeaderboardMap)}
                        className="min-h-9 w-full max-w-[16rem] rounded border border-volt-500/30 bg-[#090306] px-2 font-sans text-sm font-bold text-white outline-none transition focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                      >
                        {LEADERBOARD_MAPS.map((map) => (
                          <option key={map} value={map}>
                            {map}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-2">
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        <CalendarDays className="h-3 w-3 text-volt-400/80" aria-hidden="true" />
                        Day
                      </span>
                      <select
                        value={matchDay}
                        onChange={(event) => setMatchDay(normalizeMatchDay(event.target.value))}
                        aria-label="Tournament day for this match"
                        className="min-h-9 rounded border border-volt-500/30 bg-[#090306] px-2 font-sans text-sm font-bold text-white outline-none transition focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                      >
                        {dayNumbers.map((day) => (
                          <option key={`match-day-${day}`} value={day}>
                            Day {day}
                          </option>
                        ))}
                      </select>
                    </label>
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-wider ${
                        selectedMatch.status === 'PUBLISHED'
                          ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                          : 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          selectedMatch.status === 'PUBLISHED' ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                      {selectedMatch.status === 'PUBLISHED' ? 'Published' : 'Draft'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteMatch()}
                      disabled={busy !== null || modeData.matches.length <= 1}
                      title={
                        modeData.matches.length <= 1
                          ? 'A mode must keep at least one match'
                          : 'Delete this match'
                      }
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded border px-2.5 font-mono text-[9px] font-bold uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 ${
                        deleteConfirm === selectedMatch.matchId
                          ? 'border-rose-400/60 bg-rose-500/25 text-rose-100'
                          : 'border-rose-400/20 bg-rose-400/[0.06] text-rose-300 hover:bg-rose-400/15'
                      }`}
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      {deleteConfirm === selectedMatch.matchId ? 'Sure? Click again' : 'Delete match'}
                    </button>
                  </div>
                  {deleteConfirm === selectedMatch.matchId && (
                    <p className="mt-1 text-right font-mono text-[9px] uppercase tracking-wider text-rose-300">
                      Click again within 3 seconds · results are removed
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded border border-white/10 bg-black/25 px-2.5 py-1.5 transition-colors focus-within:border-volt-400/60">
                    <Search className="h-3.5 w-3.5 shrink-0 text-volt-400" aria-hidden="true" />
                    <label
                      htmlFor="leaderboard-result-search"
                      className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-400"
                    >
                      Find team by player name
                    </label>
                    <input
                      id="leaderboard-result-search"
                      type="text"
                      value={resultQuery}
                      onChange={(event) => setResultQuery(event.target.value)}
                      placeholder="Type any in-game name…"
                      autoComplete="off"
                      spellCheck={false}
                      className="min-h-7 min-w-[10rem] flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"
                    />
                    {resultQuery && (
                      <button
                        type="button"
                        onClick={() => setResultQuery('')}
                        className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="mt-2 space-y-1.5">
                    {visibleDraftResults.map(([entryId, result]) => {
                      const entry = entries.find((item) => item.entryId === entryId);
                      if (!entry) return null;
                      const placementNumber = Math.floor(finiteNumber(result.placement));
                      const points =
                        placementNumber > 0
                          ? calculateResultPoints(
                              placementNumber,
                              result.kills.map((kills) => nonNegativeInteger(kills)),
                              tableScoring
                            )
                          : 0;
                      const duplicate = duplicatePlacements.includes(placementNumber);
                      const invalid =
                        result.placement === '' ||
                        placementNumber < 1 ||
                        placementNumber > draftCount;
                      const shell = duplicate
                        ? 'border-amber-400/40 border-l-amber-400 bg-amber-400/[0.055]'
                        : invalid
                          ? 'border-rose-400/35 border-l-rose-400/70'
                          : 'border-white/10 border-l-volt-500/50';
                      return (
                        <div
                          key={entryId}
                          className={`rounded border border-l-[3px] bg-[#0d0408] p-2 transition-colors ${shell}`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={result.placement}
                              onChange={(event) => setPlacement(entryId, event.target.value)}
                              aria-label={`Placement for ${entry.entryName}`}
                              aria-invalid={invalid || duplicate}
                              className={`w-14 shrink-0 rounded border bg-[#090306] px-1 py-1 font-booyah text-lg text-trophy-400 outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400 ${
                                invalid || duplicate ? 'border-amber-400/60' : 'border-white/10'
                              }`}
                            >
                              <option value="">—</option>
                              {Array.from(
                                { length: Math.max(1, draftCount) },
                                (_, index) => index + 1
                              ).map((placement) => (
                                <option key={placement} value={String(placement)}>
                                  {placement}
                                </option>
                              ))}
                              {placementNumber > Math.max(1, draftCount) && (
                                <option value={result.placement}>{result.placement}</option>
                              )}
                            </select>

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold uppercase tracking-wide text-white sm:text-base">
                                {entry.entryName}
                              </p>
                              <p className="truncate text-[9px] text-zinc-500">
                                {entry.players.join(' · ') || 'Roster pending'}
                              </p>
                            </div>

                            <div className="text-right">
                              <span className="font-booyah text-xl leading-none text-trophy-400">{points}</span>
                              <span className="ml-1 font-mono text-[8px] uppercase tracking-wider text-zinc-600">
                                pts
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeResultRow(entryId)}
                              aria-label={`Remove ${entry.entryName} from this match`}
                              title="Remove from this match"
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-rose-400/15 text-rose-300/80 transition hover:border-rose-400/40 hover:bg-rose-400/10 hover:text-rose-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-2 border-t border-white/5 pt-1.5">
                            {result.kills.map((kills, index) => (
                              <label
                                key={`${entryId}-kill-${index}`}
                                className="flex min-w-0 items-center gap-1.5"
                              >
                                <span className="max-w-[8rem] truncate text-[10px] text-zinc-400">
                                  {playerCount === 1
                                    ? 'Kills'
                                    : entry.players[index] || `Player ${index + 1}`}
                                </span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  value={kills}
                                  onChange={(event) =>
                                    setKillValue(entryId, index, event.target.value)
                                  }
                                  aria-label={`Kills for ${
                                    entry.players[index] || `player ${index + 1}`
                                  } of ${entry.entryName}`}
                                  placeholder="0"
                                  className="w-12 rounded border border-white/10 bg-[#090306] px-1 py-1 text-center font-mono text-sm text-white outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                                />
                                {playerCount > 1 && (
                                  <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">
                                    kills
                                  </span>
                                )}
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    {draftCount === 0 && (
                      <div className="rounded border border-dashed border-white/15 px-4 py-8 text-center">
                        <p className="font-display text-sm font-bold uppercase tracking-wider text-zinc-500">
                          No entries in this match
                        </p>
                        <p className="mt-1 text-xs text-zinc-600">
                          Use ＋ Add entry below to bring a roster team into this battle.
                        </p>
                      </div>
                    )}
                    {draftCount > 0 && visibleDraftResults.length === 0 && (
                      <div className="rounded border border-dashed border-amber-400/25 px-4 py-8 text-center">
                        <p className="font-display text-sm font-bold uppercase tracking-wider text-amber-200">
                          No team has a player with this name.
                        </p>
                        <button
                          type="button"
                          onClick={() => setResultQuery('')}
                          className="mt-1 text-xs text-zinc-500 underline decoration-zinc-600 underline-offset-2 transition hover:text-white"
                        >
                          Clear search
                        </button>
                      </div>
                    )}
                  </div>

                  {duplicatePlacements.length > 0 && (
                    <p
                      role="alert"
                      className="mt-1.5 flex items-start gap-1.5 rounded border border-amber-400/25 bg-amber-400/[0.07] px-2 py-1.5 text-[10px] text-amber-100"
                    >
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        Duplicate placement{duplicatePlacements.length > 1 ? 's' : ''}:{' '}
                        {duplicatePlacements.map((placement) => `#${placement}`).join(', ')}.
                        Publishing is blocked until each placement is unique.
                      </span>
                    </p>
                  )}
                  {invalidPlacements > 0 && (
                    <p
                      role="alert"
                      className="mt-1.5 flex items-start gap-1.5 rounded border border-rose-400/25 bg-rose-400/[0.07] px-2 py-1.5 text-[10px] text-rose-100"
                    >
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        {invalidPlacements} row{invalidPlacements > 1 ? 's need' : ' needs'} a valid
                        placement between 1 and {draftCount}.
                      </span>
                    </p>
                  )}

                  <div className="lm-match-actions mt-2 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEntryPanelOpen((current) => !current)}
                      aria-expanded={entryPanelOpen}
                      className="clip-cta inline-flex min-h-9 items-center gap-1.5 border border-white/15 bg-white/[0.04] px-3 font-display text-[11px] font-bold uppercase tracking-wider text-zinc-200 transition hover:border-volt-400/40 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add entry
                    </button>
                    <span className="flex-1" />
                    {matchDirty && (
                      <button
                        type="button"
                        onClick={discardMatchEdits}
                        className="min-h-9 px-1 font-mono text-[9px] font-bold uppercase tracking-wider text-rose-300 underline decoration-rose-300/30 underline-offset-2 transition hover:text-rose-200"
                      >
                        Discard
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void saveMatch()}
                      disabled={busy !== null || !matchDirty}
                      className="clip-cta inline-flex min-h-9 items-center gap-1.5 border border-white/15 bg-white/[0.04] px-3 font-display text-[11px] font-bold uppercase tracking-wider text-zinc-200 transition hover:border-volt-400/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400"
                    >
                      {busy === 'match' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Save match
                    </button>
                    <button
                      type="button"
                      onClick={() => void togglePublish()}
                      disabled={busy !== null}
                      className={`clip-cta inline-flex min-h-9 items-center gap-1.5 px-3 font-display text-[11px] font-bold uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 ${
                        selectedStatus === 'PUBLISHED'
                          ? 'border border-amber-400/30 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20 focus-visible:ring-amber-300'
                          : 'bg-volt-500 text-white shadow-[0_8px_24px_rgba(225,29,56,0.2)] hover:bg-volt-400 focus-visible:ring-volt-300'
                      }`}
                    >
                      {selectedStatus === 'PUBLISHED' ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {selectedStatus === 'PUBLISHED' ? 'Unpublish' : 'Publish match'}
                    </button>
                  </div>

                  <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-500">
                    {selectedStatus === 'PUBLISHED' ? (
                      <span className="text-amber-200/90">
                        Published match: saving edits creates a version record and updates the public
                        board immediately.
                      </span>
                    ) : (
                      'Draft match: saved results stay private until you publish. Publishing saves any unsaved edits first.'
                    )}{' '}
                    Penalty is subtracted once per entry result; BOOYAH bonus applies to 1st place.
                  </p>

                  {entryPanelOpen && (
                    <div className="mt-2 rounded border border-trophy-400/20 bg-black/30 p-2.5">
                      <div className="grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                        <label className="block">
                          <span className="mb-1 block font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                            Add roster entry to this match
                          </span>
                          <select
                            value={entryToAdd}
                            onChange={(event) => setEntryToAdd(event.target.value)}
                            className="min-h-9 w-full rounded border border-white/10 bg-[#090306] px-2 text-sm text-white outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                          >
                            <option value="">
                              {addableEntries.length
                                ? 'Select a roster entry…'
                                : entries.length
                                  ? 'Every roster entry is already in this match'
                                  : 'Roster is empty — add a team below first'}
                            </option>
                            {addableEntries.map((entry) => (
                              <option key={entry.entryId} value={entry.entryId}>
                                {entry.entryName}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          onClick={() => addResultRow(entryToAdd)}
                          disabled={!entryToAdd}
                          className="clip-cta inline-flex min-h-9 items-center justify-center gap-1.5 bg-volt-500 px-3 font-display text-[11px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-volt-400 disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-300"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add to match
                        </button>
                      </div>

                      <div className="mt-2 grid gap-2 border-t border-white/10 pt-2 md:grid-cols-2">
                        <div>
                          <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                            Approved team
                          </p>
                          <div className="mt-1 grid gap-1.5">
                            <select
                              value={teamToAdd}
                              onChange={(event) => setTeamToAdd(event.target.value)}
                              className="min-h-9 w-full rounded border border-white/10 bg-[#090306] px-2 text-sm text-white outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                            >
                              <option value="">
                                {availableTeams.length
                                  ? 'Select an approved team…'
                                  : 'No approved teams available'}
                              </option>
                              {availableTeams.map((team) => (
                                <option key={team.registrationId} value={team.registrationId}>
                                  {team.entryName} · {team.registrationId}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => void addApprovedTeam()}
                              disabled={busy !== null || !teamToAdd || approvedTeamNameIsDuplicate}
                              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded border border-white/15 bg-white/[0.04] px-3 font-display text-[11px] font-bold uppercase tracking-wider text-zinc-200 transition hover:border-volt-400/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add team
                            </button>
                            {approvedTeamNameIsDuplicate && (
                              <p role="alert" className="text-[9px] text-rose-300">
                                A team with this name already exists in {mode}.
                              </p>
                            )}
                          </div>
                          <p className="mt-1 text-[9px] text-zinc-600">
                            Only approved registrations with an approved payment appear here.
                          </p>
                        </div>

                        <div>
                          <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                            Manual entry
                          </p>
                          <div className="mt-1 grid gap-1.5">
                            <input
                              type="text"
                              value={manualName}
                              onChange={(event) => setManualName(event.target.value)}
                              placeholder="Entry / team name"
                              maxLength={60}
                              className="min-h-9 w-full rounded border border-white/10 bg-[#090306] px-2 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                            />
                            <div className="grid grid-cols-2 gap-1.5">
                              {visibleManualPlayers.map((player, index) => (
                                <input
                                  key={`manual-player-${index}`}
                                  type="text"
                                  value={player}
                                  onChange={(event) =>
                                    setManualPlayers((current) =>
                                      current.map((value, itemIndex) =>
                                        itemIndex === index ? event.target.value : value
                                      )
                                    )
                                  }
                                  placeholder={`Player ${index + 1} (optional)`}
                                  maxLength={40}
                                  className={`min-h-9 w-full rounded border border-white/10 bg-[#090306] px-2 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-volt-400 focus:ring-1 focus:ring-volt-400 ${
                                    playerCount === 1 ? 'col-span-2' : ''
                                  }`}
                                />
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => void addManualEntry()}
                              disabled={
                                busy !== null ||
                                manualName.trim().length < 2 ||
                                manualNameIsDuplicate
                              }
                              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded border border-white/15 bg-white/[0.04] px-3 font-display text-[11px] font-bold uppercase tracking-wider text-zinc-200 transition hover:border-volt-400/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add manual entry
                            </button>
                            {manualNameIsDuplicate && (
                              <p role="alert" className="text-[9px] text-rose-300">
                                A team with this name already exists in {mode}.
                              </p>
                            )}
                          </div>
                          <p className="mt-1 text-[9px] text-zinc-600">
                            Leave player names blank to auto-name them. Manual entries never create a
                            registration record.
                          </p>
                        </div>
                      </div>

                      <details className="mt-2 border-t border-white/10 pt-2" open={entries.length === 0}>
                        <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400">
                          <span>Roster · {entries.length} entries</span>
                          <span className="text-zinc-600">Manage / remove</span>
                        </summary>
                        <div className="mt-1.5 space-y-1">
                          {entries.map((entry) => {
                            const used = usedEntryIds.has(entry.entryId);
                            return (
                              <div
                                key={entry.entryId}
                                className="flex flex-wrap items-center gap-1.5 rounded border border-white/10 bg-white/[0.025] px-2 py-1.5"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="truncate text-xs font-bold uppercase tracking-wide text-white">
                                      {entry.entryName}
                                    </p>
                                    <span
                                      className={`rounded border px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider ${
                                        entry.isManual
                                          ? 'border-amber-400/25 bg-amber-400/10 text-amber-200'
                                          : 'border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300'
                                      }`}
                                    >
                                      {entry.isManual ? 'Manual' : 'Approved'}
                                    </span>
                                  </div>
                                  <p className="truncate text-[9px] text-zinc-500">
                                    {entry.players.join(' · ') || 'No player names'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void removeEntry(entry)}
                                  disabled={busy !== null || used}
                                  title={used ? 'Remove this entry from its match results first' : 'Remove from roster'}
                                  className={`inline-flex min-h-7 items-center rounded border px-2 text-[9px] font-bold uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-35 ${
                                    removeEntryConfirm === entry.entryId
                                      ? 'border-rose-400/60 bg-rose-500/25 text-rose-100'
                                      : 'border-rose-400/20 bg-rose-400/[0.06] text-rose-300 hover:bg-rose-400/15'
                                  }`}
                                >
                                  {removeEntryConfirm === entry.entryId ? 'Confirm?' : 'Remove'}
                                </button>
                              </div>
                            );
                          })}
                          {entries.length === 0 && (
                            <p className="rounded border border-dashed border-white/15 px-2 py-4 text-center text-[11px] text-zinc-500">
                              No entries in {mode} yet. Add an approved team or create a manual entry.
                            </p>
                          )}
                        </div>
                        {removeEntryConfirm && (
                          <p className="mt-1 text-right font-mono text-[8px] uppercase tracking-wider text-rose-300">
                            Confirm within 3 seconds
                          </p>
                        )}
                      </details>
                    </div>
                  )}
                </>
              ) : (
                <div className="mt-2 rounded border border-dashed border-white/15 px-4 py-8 text-center">
                  <Trophy className="mx-auto h-7 w-7 text-zinc-500" aria-hidden="true" />
                  <p className="mt-2 font-display text-sm font-bold uppercase tracking-wider text-zinc-400">
                    No match selected for {mode}
                  </p>
                  <button
                    type="button"
                    onClick={() => void createMatch()}
                    disabled={busy !== null || !dayNumbers.includes(activeDay)}
                    title={
                      dayNumbers.includes(activeDay)
                        ? 'Create a match for this day'
                        : 'Add a day before creating a match'
                    }
                    className="clip-cta mt-3 inline-flex min-h-9 items-center gap-1.5 bg-volt-500 px-3 font-display text-[11px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-volt-400 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-300"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Match
                  </button>
                </div>
              )}
            </section>

            <section className="clip-corner border border-volt-500/35 bg-gradient-to-b from-arena-800/95 to-[#0a0307]/95 p-3 shadow-[0_18px_60px_rgba(0,0,0,0.45)] sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex min-w-0 flex-1 items-center gap-2 font-booyah text-lg uppercase tracking-[0.1em] text-white drop-shadow-[0_0_14px_rgba(225,29,56,0.3)] sm:text-xl">
                  <span className="h-5 w-1 shrink-0 -skew-x-12 bg-volt-500 shadow-[0_0_12px_rgba(225,29,56,0.8)]" aria-hidden="true" />
                  <Settings2 className="h-4 w-4 shrink-0 text-volt-400" aria-hidden="true" />
                  <span className="truncate">Scoring</span>
                  <span className="font-display text-xs font-bold tracking-wider text-zinc-500">· {mode} only</span>
                  <span className="ml-1 hidden h-px min-w-5 flex-1 bg-gradient-to-r from-volt-500/50 to-transparent sm:block" aria-hidden="true" />
                </h2>
                <div className="flex items-center gap-1.5">
                  {scoringDirty && (
                    <>
                      <span className="inline-flex items-center gap-1 rounded border border-amber-400/30 bg-amber-400/10 px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-200">
                        <Clock3 className="h-3 w-3" aria-hidden="true" /> Unsaved
                      </span>
                      <button
                        type="button"
                        onClick={discardScoringEdits}
                        className="text-[9px] font-bold uppercase tracking-wider text-rose-300 underline decoration-rose-300/30 underline-offset-2 hover:text-rose-200"
                      >
                        Discard
                      </button>
                    </>
                  )}
                </div>
              </div>

              {scoringForm && (
                <>
                  <div className="mt-2">
                    <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                      Placement points
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {scoringForm.placementPoints.map((points, index) => (
                        <label key={`placement-point-${index}`} className="block w-[3.2rem]">
                          <span className="block text-center font-mono text-[8px] uppercase tracking-wider text-zinc-600">
                            #{index + 1}
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={points}
                            onChange={(event) =>
                              setScoringForm((current) => {
                                if (!current) return current;
                                const next = [...current.placementPoints];
                                next[index] = event.target.value;
                                return { ...current, placementPoints: next };
                              })
                            }
                            aria-label={`Points for placement ${index + 1}`}
                            className="w-full rounded border border-white/10 bg-[#090306] px-1 py-1 text-center font-mono text-xs text-white outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="lm-scoring-controls mt-2 flex flex-wrap items-end gap-1.5">
                    <label className="block">
                      <span className="mb-1 block font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Kill point
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={scoringForm.killPoint}
                        onChange={(event) =>
                          setScoringForm((current) =>
                            current ? { ...current, killPoint: event.target.value } : current
                          )
                        }
                        className="w-20 rounded border border-white/10 bg-[#090306] px-2 py-1 font-mono text-xs text-white outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        BOOYAH bonus
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={scoringForm.booyahBonus}
                        onChange={(event) =>
                          setScoringForm((current) =>
                            current ? { ...current, booyahBonus: event.target.value } : current
                          )
                        }
                        className="w-20 rounded border border-white/10 bg-[#090306] px-2 py-1 font-mono text-xs text-white outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                        Penalty
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={scoringForm.penalty}
                        onChange={(event) =>
                          setScoringForm((current) =>
                            current ? { ...current, penalty: event.target.value } : current
                          )
                        }
                        className="w-20 rounded border border-white/10 bg-[#090306] px-2 py-1 font-mono text-xs text-white outline-none focus:border-volt-400 focus:ring-1 focus:ring-volt-400"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void saveScoring()}
                      disabled={busy !== null || !scoringDirty}
                      className="clip-cta inline-flex min-h-9 items-center gap-1.5 bg-volt-500 px-3 font-display text-[11px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-volt-400 disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-300"
                    >
                      {busy === 'scoring' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Save scoring
                    </button>
                  </div>

                  <details className="mt-2 border-t border-white/10 pt-2">
                    <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400">
                      <span className="inline-flex items-center gap-1.5">
                        <History className="h-3 w-3 text-trophy-400/80" aria-hidden="true" />
                        Version history · {visibleHistory.length}
                      </span>
                      <span className="text-zinc-700">Published changes</span>
                    </summary>
                    <div className="mt-1.5 space-y-1">
                      {visibleHistory.map((record) => (
                        <div
                          key={record.historyId}
                          className="flex items-start gap-1.5 rounded border border-white/10 bg-white/[0.02] px-2 py-1.5"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/10 bg-black/30">
                            {record.action === 'UPDATE_SCORING' ? (
                              <Settings2 className="h-2.5 w-2.5 text-trophy-400" aria-hidden="true" />
                            ) : (
                              <Swords className="h-2.5 w-2.5 text-volt-300" aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold text-zinc-200">
                              {ACTION_LABELS[record.action] || record.action}
                            </p>
                            <p className="truncate font-mono text-[8px] uppercase tracking-wider text-zinc-600">
                              {record.entityId} · {record.manager} · {formatTimestamp(record.timestamp)}
                            </p>
                          </div>
                        </div>
                      ))}
                      {visibleHistory.length === 0 && (
                        <p className="rounded border border-dashed border-white/15 px-2 py-4 text-center text-[11px] text-zinc-500">
                          No published-match or scoring changes recorded for {mode} yet.
                        </p>
                      )}
                    </div>
                  </details>
                </>
              )}
            </section>
          </div>

          <aside className="min-w-0 lg:sticky lg:top-3">
            <section className="clip-corner border border-trophy-400/55 bg-gradient-to-b from-arena-800/95 to-[#0a0307] p-3 shadow-[0_0_36px_rgba(251,191,36,0.12)] sm:p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h2 className="flex min-w-0 flex-1 items-center gap-1.5 font-booyah text-base uppercase tracking-[0.1em] text-white drop-shadow-[0_0_14px_rgba(225,29,56,0.3)] sm:text-lg">
                  <span className="h-5 w-1 shrink-0 -skew-x-12 bg-volt-500 shadow-[0_0_12px_rgba(225,29,56,0.8)]" aria-hidden="true" />
                  <Trophy className="h-4 w-4 shrink-0 text-trophy-400" aria-hidden="true" />
                  <span className="truncate">Leaderboard preview</span>
                  <span className="ml-1 hidden h-px min-w-5 flex-1 bg-gradient-to-r from-trophy-400/50 to-transparent sm:block" aria-hidden="true" />
                </h2>
                <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  Live
                  <span className="ml-1 text-zinc-500">{previewUpdated}</span>
                </span>
              </div>

              <div className="lm-preview-days mt-2 flex flex-wrap justify-center gap-1">
                {dayNumbers.map((day) => {
                  const active = previewDay === day;
                  return (
                    <button
                      key={`preview-day-${day}`}
                      type="button"
                      onClick={() => setPreviewDay(day)}
                      aria-pressed={active}
                      className={`inline-flex min-h-7 items-center border px-2 font-mono text-[9px] font-bold uppercase tracking-wider transition focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 ${
                        active
                          ? 'border-trophy-400/60 bg-trophy-400/10 text-trophy-400'
                          : 'border-white/10 bg-black/25 text-zinc-500 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      Day {day}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setPreviewDay('ALL')}
                  aria-pressed={previewDay === 'ALL'}
                  className={`inline-flex min-h-7 items-center border px-2 font-mono text-[9px] font-bold uppercase tracking-wider transition focus:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 ${
                    previewDay === 'ALL'
                      ? 'border-trophy-400/60 bg-trophy-400/10 text-trophy-400'
                      : 'border-white/10 bg-black/25 text-zinc-500 hover:border-white/25 hover:text-white'
                  }`}
                >
                  Overall
                </button>
              </div>

              <div className="mt-2 text-center">
                <p className="font-booyah text-3xl uppercase tracking-[0.08em] text-white drop-shadow-[0_0_18px_rgba(225,29,56,0.4)] sm:text-4xl">
                  {mode} · {previewDay === 'ALL' ? 'Overall' : `Day ${previewDay}`}
                </p>
                <span
                  className="mx-auto mt-1.5 block h-0.5 w-36 bg-gradient-to-r from-transparent via-volt-500 to-transparent shadow-[0_0_12px_rgba(225,29,56,0.8)]"
                  aria-hidden="true"
                />
                <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.18em] text-zinc-500">
                  {previewPublishedCount} published match
                  {previewPublishedCount === 1 ? '' : 'es'} counted
                </p>
              </div>

              {previewStandings.length > 0 ? (
                <ol className="mt-2 space-y-1">
                  {previewStandings.map((standing) => {
                    const barPercent =
                      previewMaxPoints > 0
                        ? Math.min(100, Math.max(4, (standing.totalPoints / previewMaxPoints) * 100))
                        : 0;
                    const top = standing.rank === 1;
                    return (
                      <li
                        key={standing.entryId}
                        className={`relative overflow-hidden rounded border-l-4 px-2 py-1.5 ${
                          top
                            ? 'border-trophy-400 bg-trophy-400/[0.06] shadow-[0_0_16px_rgba(251,191,36,0.12)]'
                            : 'border-volt-500/40 bg-white/[0.025]'
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-volt-500/20 via-volt-500/[0.05] to-transparent transition-[width] duration-500"
                          style={{ width: `${barPercent}%` }}
                          aria-hidden="true"
                        />
                        <div className="relative grid grid-cols-[1.6rem_minmax(0,1fr)_auto_auto] items-center gap-1.5">
                          <span
                            className={`font-booyah text-xl leading-none ${
                              top ? 'text-trophy-400' : 'text-zinc-500'
                            }`}
                          >
                            {standing.rank}
                          </span>
                          <div className="min-w-0">
                            <p className="flex min-w-0 items-center gap-1 text-xs font-bold uppercase tracking-wide text-white">
                              <span className="truncate">{standing.entryName}</span>
                              {top && (
                                <Crown className="h-3 w-3 shrink-0 text-trophy-400" aria-hidden="true" />
                              )}
                            </p>
                            <p className="truncate text-[9px] text-zinc-500">
                              {standing.players.join(' · ') || 'Roster pending'}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-zinc-400">
                            <Skull className="h-2.5 w-2.5" aria-hidden="true" />
                            {standing.totalKills}K
                          </span>
                          <span className="min-w-[3.2rem] text-right font-booyah text-2xl leading-none text-trophy-400">
                            {standing.totalPoints}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <div className="mt-3 rounded border border-dashed border-white/15 px-3 py-7 text-center">
                  <Radio className="mx-auto h-5 w-5 text-zinc-600" aria-hidden="true" />
                  <p className="mt-1.5 font-display text-sm font-bold uppercase tracking-wider text-zinc-500">
                    Waiting for the first published match
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-600">
                    Publish a {mode} match to add it to the published standings.
                  </p>
                </div>
              )}

              {bestSingleMatchKills && (
                <p className="mt-2 flex items-center gap-1.5 border-t border-white/5 pt-2 text-[10px] text-zinc-400">
                  <Flame className="h-3 w-3 shrink-0 text-volt-300" aria-hidden="true" />
                  <span className="min-w-0 truncate">
                    Best single-match kills: {bestSingleMatchKills.entryName} (
                    {bestSingleMatchKills.kills})
                  </span>
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/5 pt-2">
                <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-wider text-zinc-600">
                  <ShieldCheck className="h-3 w-3 text-trophy-400/70" aria-hidden="true" />
                  Published data only · unsaved edits previewed
                </span>
              </div>
            </section>

            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <div className="clip-corner border border-white/10 bg-arena-900/70 px-2 py-1.5 text-center">
                <p className="font-booyah text-lg text-white">{modeData?.entries.length ?? 0}</p>
                <p className="font-mono text-[8px] uppercase tracking-wider text-zinc-600">Roster</p>
              </div>
              <div className="clip-corner border border-white/10 bg-arena-900/70 px-2 py-1.5 text-center">
                <p className="font-booyah text-lg text-emerald-300">{previewPublishedCount}</p>
                <p className="font-mono text-[8px] uppercase tracking-wider text-zinc-600">Published</p>
              </div>
              <div className="clip-corner border border-white/10 bg-arena-900/70 px-2 py-1.5 text-center">
                <p className="font-booyah text-lg text-amber-300">
                  {modeData?.matches.filter((match) => match.status === 'DRAFT').length ?? 0}
                </p>
                <p className="font-mono text-[8px] uppercase tracking-wider text-zinc-600">Drafts</p>
              </div>
            </div>
          </aside>
        </div>

      {toast && (
        <div className="pointer-events-none fixed inset-x-3 top-3 z-[90] flex justify-end sm:left-auto sm:right-4">
          <div
            role={toast.type === 'error' ? 'alert' : 'status'}
            aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
            className={`pointer-events-auto flex max-w-md items-start gap-2 border px-3 py-2.5 text-xs shadow-[0_18px_50px_rgba(0,0,0,0.6)] backdrop-blur ${
              toast.type === 'error'
                ? 'border-rose-400/40 bg-rose-950/95 text-rose-100'
                : toast.type === 'info'
                  ? 'border-sky-400/30 bg-sky-950/95 text-sky-100'
                  : 'border-trophy-400/50 bg-[#1c0a10]/95 text-amber-100'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : toast.type === 'info' ? (
              <Clock3 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-trophy-400" aria-hidden="true" />
            )}
            <span className="min-w-0 flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="shrink-0 rounded p-0.5 opacity-60 transition hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
