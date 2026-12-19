'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Copy, FileDown, AlertTriangle, ArrowRight, ArrowLeft, Users, WalletCards, Clock3, CircleAlert } from 'lucide-react';
import { GameMode, PaymentMethod, PlayerEntry, PublicTournamentConfig } from '@/lib/types';
import { normalizeBdPhone } from '@/lib/validation';
import {
  createRegistrationIssue,
  getRegistrationIssueMessage,
  playerCountForMode,
  RegistrationField,
  RegistrationFormData,
  RegistrationIssue,
  isRegistrationField,
  isRegistrationIssueCode,
  registrationStepForField,
  validatePaymentStep,
  validateTeamStep,
} from '@/lib/validation/registration';
import { PaymentStep } from './PaymentStep';
import { clearAccountCache } from '@/lib/account/api';
import { translate } from '@/lib/i18n';
import { usePublicLocale } from './PublicLocaleProvider';

interface RegistrationReceipt {
  registrationId: string;
  paymentId: string;
  teamCode: string;
  mode: GameMode;
  teamName: string;
  amount: number;
  leaderPhone: string;
  leaderName?: string;
  players?: PlayerEntry[];
  subName?: string;
  subUid?: string;
  paymentMethod?: PaymentMethod;
  senderPhone?: string;
  transactionId?: string;
}

const REGISTRATION_RECEIPT_STORAGE_KEY = 'bbc-registration-receipt';
const REGISTRATION_DRAFT_STORAGE_KEY = 'bbc-registration-draft';

interface RegistrationDraft extends Omit<RegistrationFormData, 'senderPhone' | 'transactionId'> {
  step: 1 | 2 | 3;
}

interface AvailabilityCheckResult {
  available: boolean;
  issueField?: RegistrationField;
  cancelled?: boolean;
}

function isRegistrationDraft(value: unknown): value is RegistrationDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Record<string, unknown>;
  return (
    ['SOLO', 'DUO', 'SQUAD'].includes(String(draft.mode)) &&
    typeof draft.teamName === 'string' &&
    typeof draft.leaderName === 'string' &&
    typeof draft.leaderPhone === 'string' &&
    Array.isArray(draft.players) &&
    draft.players.every(isPlayerEntry) &&
    typeof draft.subName === 'string' &&
    typeof draft.subUid === 'string' &&
    (draft.paymentMethod === 'BKASH' || draft.paymentMethod === 'NAGAD') &&
    typeof draft.amount === 'number' &&
    typeof draft.rulebookAccepted === 'boolean' &&
    [1, 2, 3].includes(Number(draft.step))
  );
}

function isPlayerEntry(value: unknown): value is PlayerEntry {
  if (!value || typeof value !== 'object') return false;
  const player = value as Record<string, unknown>;
  return typeof player.name === 'string' && typeof player.uid === 'string';
}

function isRegistrationReceipt(value: unknown): value is RegistrationReceipt {
  if (!value || typeof value !== 'object') return false;
  const receipt = value as Record<string, unknown>;
  return (
    typeof receipt.registrationId === 'string' &&
    typeof receipt.paymentId === 'string' &&
    typeof receipt.teamCode === 'string' &&
    receipt.teamCode.trim().length > 0 &&
    ['SOLO', 'DUO', 'SQUAD'].includes(String(receipt.mode)) &&
    typeof receipt.teamName === 'string' &&
    typeof receipt.amount === 'number' &&
    typeof receipt.leaderPhone === 'string' &&
    (receipt.leaderName === undefined || typeof receipt.leaderName === 'string') &&
    (receipt.players === undefined || (Array.isArray(receipt.players) && receipt.players.every(isPlayerEntry))) &&
    (receipt.subName === undefined || typeof receipt.subName === 'string') &&
    (receipt.subUid === undefined || typeof receipt.subUid === 'string') &&
    (receipt.paymentMethod === undefined || receipt.paymentMethod === 'BKASH' || receipt.paymentMethod === 'NAGAD') &&
    (receipt.senderPhone === undefined || typeof receipt.senderPhone === 'string') &&
    (receipt.transactionId === undefined || typeof receipt.transactionId === 'string')
  );
}

function omitPersistedPaymentDetails(receipt: RegistrationReceipt): RegistrationReceipt {
  const persistedReceipt = {
    ...receipt,
  } as RegistrationReceipt & { senderPhone?: unknown; transactionId?: unknown };
  delete persistedReceipt.senderPhone;
  delete persistedReceipt.transactionId;
  return persistedReceipt;
}

function createRequestTimeout(timeoutMs: number) {
  const controller = typeof AbortController === 'undefined' ? null : new AbortController();
  const timer = window.setTimeout(() => {
    if (controller) controller.abort();
  }, timeoutMs);

  return {
    signal: controller ? controller.signal : undefined,
    clear: () => window.clearTimeout(timer),
  };
}

function nextDhakaMidnightMs(serverTime: string): number {
  const serverDate = new Date(serverTime);
  if (Number.isNaN(serverDate.getTime())) return NaN;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(serverDate);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(value('year'), value('month') - 1, value('day') + 1, 0, 0, 0) - (6 * 60 * 60 * 1000);
}

function InlineFieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p
      id={`${id}-error`}
      role="alert"
      className="mt-1 flex min-w-0 items-start gap-1.5 break-words text-[13px] leading-snug text-rose-300 [overflow-wrap:anywhere]"
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

export function RegistrationForm({ config }: { config: PublicTournamentConfig }) {
  const { locale } = usePublicLocale();
  const router = useRouter();
  const t = useCallback(
    (text: string, values?: Record<string, string | number>) => translate(locale, text, values),
    [locale]
  );
  const defaultMode =
    config.enabledModes.find(
      (candidate) => config.maxSlots[candidate] > config.registeredCounts[candidate]
    ) ||
    config.enabledModes[0] ||
    'SQUAD';
  const validateCurrentTeamStep = (data: RegistrationFormData) => validateTeamStep(data, locale, config);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [mode, setMode] = useState<GameMode>(defaultMode);
  const [teamName, setTeamName] = useState('');
  const [leaderName, setLeaderName] = useState('');
  const [leaderPhone, setLeaderPhone] = useState('');
  const [players, setPlayers] = useState<PlayerEntry[]>([
    { name: '', uid: '' },
    { name: '', uid: '' },
    { name: '', uid: '' },
    { name: '', uid: '' },
  ]);
  const [subName, setSubName] = useState('');
  const [subUid, setSubUid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BKASH');
  const [senderPhone, setSenderPhone] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [rulebookAccepted, setRulebookAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, RegistrationIssue>>({});
  const [touchedFields, setTouchedFields] = useState<Set<string>>(new Set());
  const [checkingFields, setCheckingFields] = useState<Set<string>>(new Set());
  const [receiptWarning, setReceiptWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkingRegistration, setCheckingRegistration] = useState(false);
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<RegistrationReceipt | null>(null);
  const [receiptRestored, setReceiptRestored] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const availabilityTimersRef = useRef<Record<string, number>>({});
  const availabilityRequestRef = useRef<Record<string, number>>({});
  const availabilityResolversRef = useRef<Record<string, (result: AvailabilityCheckResult) => void>>({});
  const uidVerificationSequencesRef = useRef<Record<string, number>>({});
  const uidVerificationAbortRef = useRef<Record<string, AbortController>>({});
  const uidVerificationTimersRef = useRef<Record<string, number>>({});
  const uidVerificationStatusRef = useRef<Record<string, { uid: string; state: 'idle' | 'checking' | 'verified' | 'error'; message: string }>>({});
  const [uidVerificationStatus, setUidVerificationStatus] = useState<Record<string, { uid: string; state: 'idle' | 'checking' | 'verified' | 'error'; message: string }>>({});

  const requiredCount = playerCountForMode(mode);
  const activePlayers = useMemo(() => players.slice(0, requiredCount), [players, requiredCount]);
  const expectedFee = config.fees[mode] || 0;
  const activeDailyRegistration = config.dailyRegistrations?.[mode];
  const backendDailyLimitReached = activeDailyRegistration?.reached ?? false;
  const [dailyLimitOverride, setDailyLimitOverride] = useState<boolean | null>(null);
  const [dailyCountdownSeconds, setDailyCountdownSeconds] = useState(0);
  const [dailyCountdownChecking, setDailyCountdownChecking] = useState(false);
  const dailyLimitReached = dailyLimitOverride ?? backendDailyLimitReached;
  const displayError =
    error && isRegistrationIssueCode(error) ? getRegistrationIssueMessage(error, locale) : error;
  const displayTeam =
    mode === 'SOLO'
      ? activePlayers[0]?.name.trim() || leaderName.trim() || 'Your team'
      : teamName.trim() || leaderName.trim() || 'Your team';
  const isPaymentStep = step === 3;
  const registrationSteps = [
    { number: 1 as const, label: t('Select Mode & Roster') },
    { number: 2 as const, label: t('Review Team Details') },
    { number: 3 as const, label: t('Payment') },
  ];

  useEffect(() => {
    const fields: Array<{ field: string; uid: string }> = activePlayers.map((player, index) => ({
      field: `players.${index}.uid`,
      uid: player.uid,
    }));
    if (subUid) fields.push({ field: 'subUid', uid: subUid });

    fields.forEach(({ field, uid }) => {
      window.clearTimeout(uidVerificationTimersRef.current[field]);
      const current = uidVerificationStatusRef.current[field];
      if (
        !/^\d{8,12}$/.test(uid) ||
        (current?.uid === uid && (current.state === 'checking' || current.state === 'verified'))
      ) return;

      uidVerificationTimersRef.current[field] = window.setTimeout(() => {
        void (async () => {
          uidVerificationAbortRef.current[field]?.abort();
          const controller = new AbortController();
          uidVerificationAbortRef.current[field] = controller;
          const sequence = (uidVerificationSequencesRef.current[field] || 0) + 1;
          uidVerificationSequencesRef.current[field] = sequence;
          const checkingStatus = { uid, state: 'checking' as const, message: t('Checking UID...') };
          uidVerificationStatusRef.current[field] = checkingStatus;
          setUidVerificationStatus((previous) => ({ ...previous, [field]: checkingStatus }));
          try {
            const response = await fetch('/api/public/verify-uid', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ uid }),
              signal: controller.signal,
            });
            const json = await response.json();
            if (sequence !== uidVerificationSequencesRef.current[field]) return;
            if (json.ok && json.data?.ign && String(json.data.uid) === uid) {
              if (/^players\.\d+\.(?:uid)$/.test(field)) {
                const index = Number(field.match(/^players\.(\d+)/)?.[1]);
                setPlayers((previous) => previous.map((player, playerIndex) =>
                  playerIndex === index ? { ...player, name: String(json.data.ign), uid } : player
                ));
              } else if (field === 'subUid') {
                setSubName(String(json.data.ign));
              }
              const verifiedStatus = { uid, state: 'verified' as const, message: t('Verified successfully') };
              uidVerificationStatusRef.current[field] = verifiedStatus;
              setUidVerificationStatus((previous) => ({ ...previous, [field]: verifiedStatus }));
            } else {
              const errorStatus = { uid, state: 'error' as const, message: String(json.error || t('Verification unavailable')) };
              uidVerificationStatusRef.current[field] = errorStatus;
              setUidVerificationStatus((previous) => ({ ...previous, [field]: errorStatus }));
            }
          } catch (error) {
            if ((error as Error).name !== 'AbortError' && sequence === uidVerificationSequencesRef.current[field]) {
              const errorStatus = { uid, state: 'error' as const, message: t('Verification unavailable') };
              uidVerificationStatusRef.current[field] = errorStatus;
              setUidVerificationStatus((previous) => ({ ...previous, [field]: errorStatus }));
            }
          }
        })();
      }, 900);
    });

  }, [activePlayers, subUid, t]);

  useEffect(() => {
    // Reset the one-time backend confirmation when the server-provided limit state changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDailyLimitOverride(null);
  }, [backendDailyLimitReached, mode]);

  useEffect(() => {
    if (!dailyLimitReached || !config.dailyRegistrationReopenAt) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDailyCountdownSeconds(0);
      return;
    }

    let completedCheck = false;
    const serverTimeMs = Date.parse(config.serverTime);
    const serverOffset = Number.isFinite(serverTimeMs) ? serverTimeMs - Date.now() : 0;
    const reopenTimeMs = Number.isFinite(Date.parse(config.dailyRegistrationReopenAt))
      ? Date.parse(config.dailyRegistrationReopenAt)
      : nextDhakaMidnightMs(config.serverTime);

    const checkBackendAfterReset = async () => {
      setDailyCountdownChecking(true);
      try {
        const response = await fetch('/api/public/config', { cache: 'no-store' });
        const latest = await response.json();
        const latestData = latest?.data as PublicTournamentConfig | undefined;
        if (latestData) {
          const latestReached = latestData.dailyRegistrations?.[mode]?.reached ?? false;
          setDailyLimitOverride(latestReached);
          if (!latestReached) router.refresh();
        }
      } finally {
        setDailyCountdownChecking(false);
      }
    };

    const updateCountdown = () => {
      if (!Number.isFinite(reopenTimeMs)) {
        setDailyCountdownSeconds(0);
        return;
      }
      const authoritativeNow = Date.now() + serverOffset;
      const remaining = Math.max(0, Math.ceil((reopenTimeMs - authoritativeNow) / 1000));
      setDailyCountdownSeconds(remaining);
      if (remaining === 0 && !completedCheck) {
        completedCheck = true;
        void checkBackendAfterReset();
      }
    };

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [activeDailyRegistration?.limit, activeDailyRegistration?.count, config.dailyRegistrationReopenAt, config.serverTime, dailyLimitReached, mode, router]);

  const stepHasErrors = (number: 1 | 2 | 3) =>
    Object.keys(fieldErrors).some((field) => {
      if (number === 2) return false;
      return isRegistrationField(field) && registrationStepForField(field) === number;
    });

  const availabilityFailureCode = (code: unknown): RegistrationIssue['code'] => {
    if (code === 'NOT_CONFIGURED' || code === 'INVALID_URL') {
      return 'AVAILABILITY_SETUP_REQUIRED';
    }
    if (
      typeof code === 'string' &&
      [
        'UNKNOWN_ACTION',
        'DEPLOYMENT_NOT_FOUND',
        'ACCESS_DENIED',
        'SECRET_MISMATCH',
        'UPSTREAM_ERROR',
        'TIMEOUT',
        'NETWORK_ERROR',
        'NON_JSON_RESPONSE',
        'INVALID_RESPONSE',
        'UNEXPECTED_REDIRECT',
        'TOO_MANY_REDIRECTS',
      ].includes(code)
    ) {
      return 'AVAILABILITY_UNAVAILABLE';
    }
    return 'CHECK_FAILED';
  };

  useEffect(() => {
    try {
      const savedReceipt = sessionStorage.getItem(REGISTRATION_RECEIPT_STORAGE_KEY);
      if (savedReceipt) {
        const parsedReceipt: unknown = JSON.parse(savedReceipt);
        if (isRegistrationReceipt(parsedReceipt)) {
          const safeReceipt = omitPersistedPaymentDetails(parsedReceipt);
          try {
            sessionStorage.setItem(REGISTRATION_RECEIPT_STORAGE_KEY, JSON.stringify(safeReceipt));
          } catch (storageError) {
            console.error('Unable to remove payment details from the saved receipt.', storageError);
          }
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setReceipt(safeReceipt);
          setStep(4);
        } else {
          console.error('Saved registration receipt has an invalid format.');
          sessionStorage.removeItem(REGISTRATION_RECEIPT_STORAGE_KEY);
          setReceiptWarning('A saved registration receipt could not be restored. Use your copied Team Code if you have one.');
        }
      } else {
        const savedDraft = sessionStorage.getItem(REGISTRATION_DRAFT_STORAGE_KEY);
        if (savedDraft) {
          const parsedDraft: unknown = JSON.parse(savedDraft);
          if (isRegistrationDraft(parsedDraft)) {
            setMode(parsedDraft.mode);
            setTeamName(parsedDraft.teamName);
            setLeaderName(parsedDraft.leaderName);
            setLeaderPhone(parsedDraft.leaderPhone);
            setPlayers(parsedDraft.players);
            setSubName(parsedDraft.subName);
            setSubUid(parsedDraft.subUid);
            setPaymentMethod(parsedDraft.paymentMethod);
            setSenderPhone('');
            setTransactionId('');
            setRulebookAccepted(parsedDraft.rulebookAccepted);
            setStep(parsedDraft.step);
          } else {
            console.error('Saved registration draft has an invalid format.');
            sessionStorage.removeItem(REGISTRATION_DRAFT_STORAGE_KEY);
          }
        }
      }
    } catch (storageError) {
      console.error('Unable to restore the saved registration data.', storageError);
      setReceiptWarning('Saved registration data could not be restored. Please re-enter your details.');
    } finally {
      setReceiptRestored(true);
    }
  }, []);

  useEffect(() => {
    if (!receiptRestored) return;
    if (receipt) {
      try {
        sessionStorage.removeItem(REGISTRATION_DRAFT_STORAGE_KEY);
      } catch (storageError) {
        console.error('Unable to clear the saved registration draft.', storageError);
      }
      return;
    }

    const draft: RegistrationDraft = {
      mode,
      teamName,
      leaderName,
      leaderPhone,
      players,
      subName,
      subUid,
      paymentMethod,
      amount: expectedFee,
      rulebookAccepted,
      step: step === 4 ? 3 : step,
    };
    try {
      sessionStorage.setItem(REGISTRATION_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch (storageError) {
      console.error('Unable to save the registration draft in this browser session.', storageError);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReceiptWarning('Your draft could not be saved in this browser session. Keep this page open and retry.');
    }
  }, [
    expectedFee,
    leaderName,
    leaderPhone,
    mode,
    paymentMethod,
    players,
    receipt,
    receiptRestored,
    rulebookAccepted,
    step,
    subName,
    subUid,
    teamName,
  ]);

  useEffect(
    () => () => {
      Object.entries(availabilityTimersRef.current).forEach(([field, timer]) => {
        window.clearTimeout(timer);
        availabilityRequestRef.current[field] = (availabilityRequestRef.current[field] || 0) + 1;
      });
      Object.entries(availabilityResolversRef.current).forEach(([field, resolve]) => {
        delete availabilityResolversRef.current[field];
        resolve({ available: false, cancelled: true });
      });
    },
    []
  );

  const formData: RegistrationFormData = {
    mode,
    teamName,
    leaderName,
    leaderPhone,
    players,
    subName,
    subUid,
    paymentMethod,
    senderPhone,
    transactionId,
    amount: expectedFee,
    rulebookAccepted,
  };

  const teamFields = [
    'mode',
    'teamName',
    'leaderName',
    'leaderPhone',
    ...players.flatMap((_, index) => [`players.${index}.name`, `players.${index}.uid`]),
    'subName',
    'subUid',
  ];
  const currentTeamFields = [
    'mode',
    ...(mode === 'SOLO' ? [] : ['teamName']),
    'leaderName',
    'leaderPhone',
    ...activePlayers.flatMap((_, index) => [`players.${index}.name`, `players.${index}.uid`]),
    'subName',
    'subUid',
  ];

  const fieldId = (field: string) => {
    if (field.startsWith('players.')) {
      const [, index, part] = field.split('.');
      return `player-${index}-${part}`;
    }
    if (field === 'senderPhone') return 'payment-sender-phone';
    if (field === 'transactionId') return 'payment-trx-id';
    if (field === 'rulebookAccepted') return 'rulebook-agreement';
    if (field === 'paymentMethod') return 'payment-method';
    if (field === 'mode') return 'mode-selection';
    return field;
  };

  const focusField = (field: string) => {
    window.setTimeout(() => {
      const target = document.getElementById(fieldId(field));
      if (!(target instanceof HTMLElement)) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.focus({ preventScroll: true });
      window.requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      });
    }, 40);
  };

  const markTouched = (field: string) => {
    setTouchedFields((previous) => new Set(previous).add(field));
  };

  const visibleError = (field: string) =>
    touchedFields.has(field) && fieldErrors[field]
      ? getRegistrationIssueMessage(fieldErrors[field].code, locale)
      : undefined;

  const setFieldIssue = (field: string, issue?: RegistrationIssue) => {
    setFieldErrors((previous) => {
      const next = { ...previous };
      if (issue) next[field] = issue;
      else delete next[field];
      return next;
    });
  };

  const cancelAvailabilityCheck = (field: string) => {
    const timer = availabilityTimersRef.current[field];
    if (timer) window.clearTimeout(timer);
    availabilityRequestRef.current[field] = (availabilityRequestRef.current[field] || 0) + 1;
    const resolve = availabilityResolversRef.current[field];
    delete availabilityResolversRef.current[field];
    resolve?.({ available: false, cancelled: true });
    setCheckingFields((previous) => {
      const next = new Set(previous);
      next.delete(field);
      return next;
    });
  };

  const refreshTouchedTeamErrors = (data: RegistrationFormData, changedField: string) => {
    const localIssues = validateCurrentTeamStep(data);
    const playerNameFields = teamFields.filter((field) => field.startsWith('players.') && field.endsWith('.name'));
    const playerUidFields = teamFields.filter((field) => field.startsWith('players.') && field.endsWith('.uid'));
    const related = changedField === 'mode'
      ? teamFields
      : /^players\.\d+\.name$/.test(changedField)
      ? [...playerNameFields, 'subName']
      : /^players\.\d+\.uid$/.test(changedField)
      ? playerUidFields
      : changedField === 'subName'
      ? [...playerNameFields, 'subName', 'subUid']
      : changedField === 'subUid'
      ? ['subName', 'subUid']
      : [changedField];
    setFieldErrors((previous) => {
      const next = { ...previous };
      related.forEach((field) => {
        if (!touchedFields.has(field)) return;
        delete next[field];
        const issue = localIssues.find((candidate) => candidate.field === field);
        if (issue) next[field] = issue;
      });
      return next;
    });
  };

  const handleTeamFieldBlur = (field: RegistrationField, value: string) => {
    markTouched(field);
    const localIssue = validateCurrentTeamStep(formData).find((issue) => issue.field === field);
    setFieldIssue(field, localIssue);
    if (
      localIssue ||
      (field !== 'teamName' &&
        field !== 'leaderPhone' &&
        field !== 'subName' &&
        field !== 'subUid' &&
        !/^players\.\d+\.(name|uid)$/.test(field))
    ) {
      return;
    }
    void checkAvailability(field, value);
  };

  const handleTeamFieldChange = (
    field: RegistrationField,
    value: string,
    update: (nextValue: string) => void
  ) => {
    cancelAvailabilityCheck(field);
    update(value);
    setFieldIssue(field);
    setError(null);
    const relatedFieldTouched =
      (field === 'subName' && touchedFields.has('subUid')) ||
      (field === 'subUid' && touchedFields.has('subName'));
    if (!touchedFields.has(field) && !relatedFieldTouched) return;

    const nextData: RegistrationFormData = { ...formData };
    if (field === 'teamName') nextData.teamName = value;
    else if (field === 'leaderName') nextData.leaderName = value;
    else if (field === 'leaderPhone') nextData.leaderPhone = value;
    else if (field === 'subName') nextData.subName = value;
    else if (field === 'subUid') nextData.subUid = value;
    refreshTouchedTeamErrors(nextData, field);
  };

  const checkAvailability = (
    field: RegistrationField,
    value: string,
    debounce = true,
    checkedMode: GameMode = mode
  ) =>
    new Promise<AvailabilityCheckResult>((resolve) => {
      const previousTimer = availabilityTimersRef.current[field];
      if (previousTimer) window.clearTimeout(previousTimer);
      availabilityResolversRef.current[field]?.({ available: false, cancelled: true });
      const requestId = (availabilityRequestRef.current[field] || 0) + 1;
      availabilityRequestRef.current[field] = requestId;
      availabilityResolversRef.current[field] = resolve;
      const finish = (result: AvailabilityCheckResult) => {
        if (availabilityRequestRef.current[field] === requestId) {
          delete availabilityResolversRef.current[field];
        }
        resolve(result);
      };

      setCheckingFields((previous) => new Set(previous).add(field));
      setError((previous) =>
        previous === 'CHECK_FAILED' ||
        previous === 'AVAILABILITY_UNAVAILABLE' ||
        previous === 'AVAILABILITY_SETUP_REQUIRED'
          ? null
          : previous
      );
      const run = async () => {
        const requestTimeout = createRequestTimeout(35_000);
        try {
          const response = await fetch('/api/public/registration-availability', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode: checkedMode, field, value }),
            signal: requestTimeout.signal,
          });
          const result = await response.json();
          if (availabilityRequestRef.current[field] !== requestId) {
            finish({ available: false, cancelled: true });
            return;
          }
          const serverErrors = Array.isArray(result.errors) ? result.errors : [];
          if (!response.ok || !result.ok) {
            const serverIssue = serverErrors.find(
              (item: unknown): item is { field: string; code: string } =>
                Boolean(item && typeof item === 'object' && 'field' in item && 'code' in item)
            );
            if (!serverIssue || !isRegistrationField(serverIssue.field)) {
              setError(availabilityFailureCode(result.code));
              finish({ available: false });
              return;
            }
            const code = isRegistrationIssueCode(serverIssue.code) ? serverIssue.code : 'CHECK_FAILED';
            const issue = createRegistrationIssue(serverIssue.field, code, locale);
            markTouched(serverIssue.field);
            setFieldIssue(serverIssue.field, issue);
            finish({ available: false, issueField: serverIssue.field });
            return;
          }
          setFieldIssue(field);
          finish({ available: true });
        } catch {
          if (availabilityRequestRef.current[field] === requestId) {
            setError('CHECK_FAILED');
          }
          finish({ available: false });
        } finally {
          requestTimeout.clear();
          if (availabilityRequestRef.current[field] === requestId) {
            setCheckingFields((previous) => {
              const next = new Set(previous);
              next.delete(field);
              return next;
            });
          }
        }
      };

      availabilityTimersRef.current[field] = window.setTimeout(run, debounce ? 300 : 0);
    });

  const validateStepFields = (issues: RegistrationIssue[], fields: string[]) => {
    setTouchedFields((previous) => new Set([...previous, ...fields]));
    setFieldErrors((previous) => {
      const next = { ...previous };
      fields.forEach((field) => delete next[field]);
      issues.forEach((issue) => {
        next[issue.field] = issue;
      });
      return next;
    });
  };

  const updatePlayer = (index: number, field: 'name' | 'uid', val: string) => {
    const value = field === 'uid' ? val.replace(/\D/g, '').slice(0, 12) : val;
    const next = [...players];
    next[index] = field === 'uid'
      ? { name: '', uid: value }
      : { ...next[index], [field]: value };
    setPlayers(next);
    const fieldKey = `players.${index}.${field}`;
    if (field === 'uid') {
      uidVerificationAbortRef.current[fieldKey]?.abort();
      uidVerificationSequencesRef.current[fieldKey] = (uidVerificationSequencesRef.current[fieldKey] || 0) + 1;
      uidVerificationStatusRef.current[fieldKey] = { uid: value, state: 'idle', message: '' };
      setUidVerificationStatus((previous) => ({
        ...previous,
        [fieldKey]: { uid: value, state: 'idle', message: '' },
      }));
    }
    cancelAvailabilityCheck(fieldKey);
    const relatedPlayerFieldTouched =
      field === 'name'
        ? touchedFields.has('subName') ||
          teamFields.some((item) => item.startsWith('players.') && item.endsWith('.name') && touchedFields.has(item))
        : teamFields.some((item) => item.startsWith('players.') && item.endsWith('.uid') && touchedFields.has(item));
    if (touchedFields.has(fieldKey) || relatedPlayerFieldTouched) {
      refreshTouchedTeamErrors({ ...formData, players: next }, fieldKey);
    } else {
      setFieldIssue(fieldKey);
    }
    setError(null);
  };

  const handleReviewRoster = async () => {
    if (checkingRegistration) return;
    setError(null);
    const teamIssues = validateCurrentTeamStep(formData);
    validateStepFields(teamIssues, currentTeamFields);
    if (teamIssues.length) {
      focusField(teamIssues[0].field);
      return;
    }

    setCheckingRegistration(true);
    const availabilityFields: Array<[RegistrationField, string]> = [
      ['leaderPhone', leaderPhone],
      ...(mode === 'SOLO' ? [] : [['teamName', teamName] as [RegistrationField, string]]),
      ...activePlayers.map((player, index) => [`players.${index}.name`, player.name] as [RegistrationField, string]),
      ...activePlayers.map((player, index) => [`players.${index}.uid`, player.uid] as [RegistrationField, string]),
      ...(subName.trim() ? [['subName', subName] as [RegistrationField, string]] : []),
      ...(subUid.trim() ? [['subUid', subUid] as [RegistrationField, string]] : []),
    ];
    const results = await Promise.all(
      availabilityFields.map(([field, value]) => checkAvailability(field, value, false))
    );
    setCheckingRegistration(false);
    const firstUnavailable = results.find((result) => !result.available && !result.cancelled);
    if (firstUnavailable) {
      if (firstUnavailable.issueField) focusField(firstUnavailable.issueField);
      return;
    }
    if (results.some((result) => !result.available)) return;
    setStep(2);
  };

  const handleProceedToPayment = () => {
    setError(null);
    const teamIssues = validateCurrentTeamStep(formData);
    validateStepFields(teamIssues, currentTeamFields);
    if (teamIssues.length) {
      setStep(registrationStepForField(teamIssues[0].field));
      focusField(teamIssues[0].field);
      return;
    }
    setStep(3);
  };

  const handleSubmit = async () => {
    setError(null);
    setReceiptWarning(null);
    const teamIssues = validateCurrentTeamStep(formData);
    validateStepFields(teamIssues, currentTeamFields);
    if (teamIssues.length) {
      setStep(1);
      focusField(teamIssues[0].field);
      return;
    }

    const paymentFields = ['senderPhone', 'transactionId', 'paymentMethod', 'rulebookAccepted'];
    const paymentIssues = validatePaymentStep(formData, locale);
    validateStepFields(paymentIssues, paymentFields);
    if (paymentIssues.length) {
      setStep(3);
      focusField(paymentIssues[0].field);
      return;
    }

    const payload = {
      mode,
      teamName: mode === 'SOLO' ? activePlayers[0]?.name || '' : teamName,
      leaderName,
      leaderPhone,
      players: activePlayers,
      subName,
      subUid,
      paymentMethod,
      senderPhone,
      transactionId,
      amount: expectedFee,
      rulebookAccepted,
    };

    setSubmitting(true);
    const requestTimeout = createRequestTimeout(35_000);
    try {
      const response = await fetch('/api/public/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: requestTimeout.signal,
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        if (response.status === 401) {
          router.push('/signin?message=signin-required&next=%2Fregister');
          return;
        }
        const serverErrors = Array.isArray(result.errors) ? result.errors : [];
        const mappedIssues: RegistrationIssue[] = serverErrors.flatMap((item: unknown) => {
          if (
            !item ||
            typeof item !== 'object' ||
            !('field' in item) ||
            !('code' in item) ||
            typeof item.field !== 'string' ||
            typeof item.code !== 'string' ||
            !isRegistrationField(item.field) ||
            !isRegistrationIssueCode(item.code)
          ) {
            return [];
          }
          return [createRegistrationIssue(item.field, item.code, locale)];
        });
        if (mappedIssues.length) {
          setFieldErrors((previous) => {
            const next = { ...previous };
            mappedIssues.forEach((issue) => {
              next[issue.field] = issue;
            });
            return next;
          });
          setTouchedFields((previous) => new Set([...previous, ...mappedIssues.map((issue) => issue.field)]));
          const firstIssue = mappedIssues[0];
          setStep(registrationStepForField(firstIssue.field));
          focusField(firstIssue.field);
        } else {
          setError('SUBMIT_RETRY');
        }
      } else if (typeof result.data?.teamCode !== 'string' || !result.data.teamCode.trim()) {
        setError(
          'Your registration was received, but a Team Code was not returned. Do not submit again; please contact the organizer.'
        );
      } else {
        clearAccountCache(['listRegistrations']);
        const newReceipt: RegistrationReceipt = {
          ...result.data,
          teamCode: result.data.teamCode.trim(),
          mode,
          teamName: payload.teamName,
          amount: expectedFee,
          leaderPhone: payload.leaderPhone,
          leaderName,
          players: activePlayers,
          subName: subName.trim(),
          subUid: subUid.trim(),
          paymentMethod,
          senderPhone: payload.senderPhone,
          transactionId,
        };
        setReceipt(newReceipt);
        try {
          sessionStorage.setItem(
            REGISTRATION_RECEIPT_STORAGE_KEY,
            JSON.stringify(omitPersistedPaymentDetails(newReceipt))
          );
          sessionStorage.removeItem(REGISTRATION_DRAFT_STORAGE_KEY);
        } catch (storageError) {
          console.error('Unable to save the registration receipt in this browser session.', storageError);
          setReceiptWarning('Registration succeeded, but this browser could not save your receipt. Copy your Team Code before leaving or refreshing.');
        }
        setStep(4);
        window.setTimeout(() => {
          const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          panelRef.current?.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'start',
          });
        }, 60);
      }
    } catch {
      setError('SUBMIT_RETRY');
    } finally {
      requestTimeout.clear();
      setSubmitting(false);
    }
  };

  const copyTeamCode = async () => {
    if (!receipt?.teamCode) return;
    await navigator.clipboard.writeText(receipt.teamCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const downloadReceipt = () => {
    if (!receipt) return;
    const receiptText = [
      t('Tournament:') + ` ${config.tournamentName}`,
      t('Team/Player:') + ` ${receipt.teamName}`,
      t('Mode:') + ` ${receipt.mode}`,
      t('Registration ID:') + ` ${receipt.registrationId}`,
      t('Private Team Code:') + ` ${receipt.teamCode}`,
      t("Captain's Registered Phone:") + ` ${receipt.leaderPhone}`,
      t('Entry Fee:') + ` ${receipt.amount} BDT`,
      t('Payment Status: Pending review'),
      '',
      t('To check your status, enter your team code and captain’s registered phone number on the Register & Status page.'),
      t('Keep your team code private. Do not share it with others.'),
    ].join('\n');
    const blob = new Blob(['\uFEFF', receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${receipt.teamCode.toLowerCase()}-receipt.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  if (!receiptRestored) {
    return (
      <div role="status" className="bg-arena-900 border border-red-500/25 rounded-lg p-5 sm:p-8 text-sm text-slate-300">
        {t('Checking for a saved registration receipt...')}
      </div>
    );
  }

  return (
    <div
      ref={panelRef}
      className={isPaymentStep ? 'w-full' : 'bg-arena-900 border border-red-500/25 rounded-lg p-5 sm:p-8 space-y-6'}
    >
      {dailyLimitReached && (
        <div role="status" aria-live="polite" className="rounded border border-amber-500/50 bg-amber-950/40 px-4 py-3 text-center">
          <p className="font-display text-lg font-bold uppercase text-amber-200">Daily Registration Limit Reached</p>
          <p className="mt-1 text-sm text-slate-300">Registration will reopen in:</p>
          <p className="mt-1 font-mono text-xl font-bold text-white">
            {String(Math.floor(dailyCountdownSeconds / 3600)).padStart(2, '0')} Hours :{' '}
            {String(Math.floor((dailyCountdownSeconds % 3600) / 60)).padStart(2, '0')} Minutes :{' '}
            {String(dailyCountdownSeconds % 60).padStart(2, '0')} Seconds
          </p>
          {dailyCountdownChecking && <p className="mt-1 text-xs text-slate-400">Checking the server for the next registration period...</p>}
        </div>
      )}
      {step !== 4 && (
        <>
        <nav aria-label={t('Registration steps')} className="mb-5">
          <ol className="flex items-start">
            {registrationSteps.map(({ number, label }) => {
              const hasErrors = stepHasErrors(number);
              const complete = number < step && !hasErrors;
              const current = number === step;
              const stateLabel = hasErrors
                ? t('Has errors')
                : complete
                  ? t('Complete')
                  : current
                    ? t('Current step')
                    : t('Not started');
              return (
                <li key={number} className="relative min-w-0 flex-1">
                  {number < registrationSteps.length && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-1/2 right-[-50%] top-4 h-px ${
                        complete ? 'bg-emerald-500/70' : 'bg-slate-700'
                      }`}
                    />
                  )}
                  <button
                    type="button"
                    aria-current={current ? 'step' : undefined}
                    aria-label={`${label}: ${stateLabel}`}
                    onClick={() => number < step && setStep(number)}
                    disabled={number >= step}
                    className={`relative z-10 flex min-h-16 w-full min-w-0 flex-col items-center gap-2 px-1 text-center text-[10px] leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt-400 sm:text-xs ${
                      hasErrors
                        ? 'text-rose-200'
                        : current
                          ? 'text-white'
                          : complete
                            ? 'text-emerald-200'
                            : 'text-slate-400'
                    } disabled:cursor-default`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border bg-arena-900 text-xs font-bold ${
                        hasErrors
                          ? 'border-rose-500 text-rose-200'
                          : current
                            ? 'border-volt-400 bg-volt-500/20 text-white'
                            : complete
                              ? 'border-emerald-500 text-emerald-200'
                              : 'border-slate-700 text-slate-400'
                      }`}
                    >
                      {hasErrors ? '!' : complete ? '✓' : number}
                    </span>
                    <span className="max-w-full break-words">{label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      {step < 3 && (
        <>
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-volt-400">
                {t('STEP {step} OF 3', { step })}
              </span>
              <h2 className="font-display text-2xl sm:text-3xl uppercase font-bold text-white">
                {step === 1 && t('Select Mode & Roster')}
                {step === 2 && t('Review Team Details')}
              </h2>
            </div>
            <div className="text-right">
              <div className="text-xs uppercase text-zinc-400">{t('Entry Fee')}</div>
              <div className="font-display text-xl font-bold text-trophy-400">{expectedFee} BDT</div>
            </div>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2.5 bg-rose-950/70 border border-rose-500/40 text-rose-200 px-4 py-3 rounded text-sm">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <span>{displayError?.startsWith('Your registration was received') ? t(displayError) : displayError}</span>
            </div>
          )}

          {receiptWarning && (
            <div role="status" className="bg-amber-950/60 border border-amber-500/40 text-amber-100 px-4 py-3 rounded text-sm">
              {t(receiptWarning)}
            </div>
          )}
        </>
      )}
        </>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              1. {t('Choose Enabled Mode')}
            </label>
            <div className="flex flex-col gap-3 md:flex-row md:items-stretch">
              <div className="min-w-0 flex-1">
                <div
                  id="mode-selection"
                  role="group"
                  tabIndex={-1}
                  aria-describedby={visibleError('mode') ? 'mode-error' : undefined}
                  className="grid grid-cols-3 gap-2.5"
                >
                  {(['SOLO', 'DUO', 'SQUAD'] as GameMode[]).map((m) => {
                    const enabled = config.enabledModes.includes(m);
                    const left = Math.max(0, (config.maxSlots[m] || 0) - (config.registeredCounts[m] || 0));
                    const full = left === 0;
                    return (
                      <button
                        key={m}
                        id={mode === m ? 'mode' : undefined}
                        type="button"
                        disabled={!enabled || full}
                        aria-pressed={mode === m}
                        onClick={() => {
                          const nextData = { ...formData, mode: m };
                          Object.keys(availabilityRequestRef.current).forEach(cancelAvailabilityCheck);
                          setMode(m);
                          markTouched('mode');
                          setFieldIssue('mode');
                          refreshTouchedTeamErrors(nextData, 'mode');
                        }}
                        className={`p-3 rounded border text-left transition-colors ${
                          mode === m && visibleError('mode')
                            ? 'bg-rose-500/10 border-rose-500 text-white'
                            : mode === m
                            ? 'bg-volt-500/15 border-volt-400 text-white'
                            : 'bg-arena-950 border-slate-800 text-slate-400 hover:border-slate-600'
                        } disabled:opacity-40 disabled:cursor-not-allowed`}
                      >
                        <div className="font-display text-lg font-bold">{m}</div>
                        <div className="text-xs text-trophy-400 font-semibold">{config.fees[m]} BDT</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {!enabled ? t('Disabled') : full ? t('Full') : t('{left} slots left', { left })}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <InlineFieldError id="mode" message={visibleError('mode')} />
                {checkingFields.has('mode') && (
                  <p role="status" className="mt-1 text-[13px] text-slate-300">{t('Checking...')}</p>
                )}
              </div>

              {config.dailyRegistrations && (
                <aside
                  aria-label="Daily registration limits"
                  className="shrink-0 rounded border border-slate-800 bg-arena-950 px-3 py-2 md:w-[178px]"
                >
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-volt-400">
                    {mode} Daily Limit
                  </p>
                  {(() => {
                    const daily = config.dailyRegistrations?.[mode];
                    if (!daily) return null;
                    const remaining = Math.max(0, daily.limit - daily.count);
                    return (
                      <div className="space-y-1 text-[11px] text-slate-300">
                        <div className="flex items-center justify-between gap-2">
                          <span>Used</span>
                          <span className="font-bold text-white">{daily.count}/{daily.limit}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span>Remaining</span>
                          <span className="font-bold text-white">{remaining}</span>
                        </div>
                      </div>
                    );
                  })()}
                </aside>
              )}
            </div>
          </div>

          <fieldset disabled={dailyLimitReached} className="contents">
          {mode !== 'SOLO' && (
            <div>
              <label htmlFor="teamName" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                {t('Team Name')} *
              </label>
              <input
                id="teamName"
                type="text"
                maxLength={40}
                value={teamName}
                onChange={(e) =>
                  handleTeamFieldChange('teamName', e.target.value, (value) => setTeamName(value))
                }
                onBlur={(e) => handleTeamFieldBlur('teamName', e.target.value)}
                aria-invalid={Boolean(visibleError('teamName'))}
                aria-describedby={visibleError('teamName') ? 'teamName-error' : undefined}
                placeholder={t('e.g., Baliadangi Warriors')}
                className={`min-h-11 w-full rounded border bg-arena-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-volt-400 ${
                  visibleError('teamName') ? 'border-rose-500' : 'border-slate-700'
                }`}
              />
              <InlineFieldError id="teamName" message={visibleError('teamName')} />
              {checkingFields.has('teamName') && (
                <p role="status" className="mt-1 text-[13px] text-slate-300">{t('Checking...')}</p>
              )}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="leaderName" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                {t(mode === 'SOLO' ? 'Player Real Name *' : 'Team Captain Name *')}
              </label>
              <input
                id="leaderName"
                type="text"
                maxLength={40}
                value={leaderName}
                onChange={(e) =>
                  handleTeamFieldChange('leaderName', e.target.value, (value) => setLeaderName(value))
                }
                onBlur={() => handleTeamFieldBlur('leaderName', leaderName)}
                aria-invalid={Boolean(visibleError('leaderName'))}
                aria-describedby={visibleError('leaderName') ? 'leaderName-error' : undefined}
                placeholder={t('Full name')}
                className={`min-h-11 w-full rounded border bg-arena-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-volt-400 ${
                  visibleError('leaderName') ? 'border-rose-500' : 'border-slate-700'
                }`}
              />
              <InlineFieldError id="leaderName" message={visibleError('leaderName')} />
            </div>

            <div>
              <label htmlFor="leaderPhone" className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                {t('Captain Phone (Bangladesh) *')}
              </label>
              <input
                id="leaderPhone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                maxLength={11}
                value={leaderPhone}
                onChange={(e) =>
                  handleTeamFieldChange(
                    'leaderPhone',
                    e.target.value.replace(/\D/g, '').slice(0, 11),
                    (value) => setLeaderPhone(value)
                  )
                }
                onBlur={() => handleTeamFieldBlur('leaderPhone', leaderPhone)}
                aria-invalid={Boolean(visibleError('leaderPhone'))}
                aria-describedby={visibleError('leaderPhone') ? 'leaderPhone-error' : undefined}
                placeholder="01XXXXXXXXX"
                className={`min-h-11 w-full rounded border bg-arena-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-volt-400 ${
                  visibleError('leaderPhone') ? 'border-rose-500' : 'border-slate-700'
                }`}
              />
              <InlineFieldError id="leaderPhone" message={visibleError('leaderPhone')} />
              {checkingFields.has('leaderPhone') && (
                <p role="status" className="mt-1 text-[13px] text-slate-300">{t('Checking...')}</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t(requiredCount === 1 ? 'Starting Roster ({count} Player) *' : 'Starting Roster ({count} Players) *', { count: requiredCount })}
            </div>
            {activePlayers.map((p, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-arena-950/70 p-3 rounded border border-slate-800">
                <div>
                  <input
                    id={`player-${idx}-name`}
                    type="text"
                    maxLength={40}
                    value={p.name}
                    readOnly
                    onChange={undefined}
                    placeholder={t('Player {index} In-Game Name (IGN)', { index: idx + 1 })}
                    aria-label={t('Player {index} In-Game Name', { index: idx + 1 })}
                    aria-invalid={Boolean(visibleError(`players.${idx}.name`))}
                    aria-describedby={`player-${idx}-help${visibleError(`players.${idx}.name`) ? ` player-${idx}-name-error` : ''}`}
                    className={`min-h-11 w-full rounded border bg-arena-900 px-3 py-2 text-sm text-white outline-none focus:border-volt-400 ${
                      visibleError(`players.${idx}.name`) ? 'border-rose-500' : 'border-slate-700'
                    }`}
                  />
                  <p id={`player-${idx}-help`} className="mt-1 text-[13px] leading-snug text-slate-400">
                    {t('Copy the exact in-game name, including symbols, spaces and capital letters.')}
                  </p>
                  <InlineFieldError id={`player-${idx}-name`} message={visibleError(`players.${idx}.name`)} />
                  {uidVerificationStatus[`players.${idx}.uid`] && uidVerificationStatus[`players.${idx}.uid`].uid === p.uid && uidVerificationStatus[`players.${idx}.uid`].message && (
                    <p role="status" className={`mt-1 text-[13px] ${uidVerificationStatus[`players.${idx}.uid`].state === 'verified' ? 'text-emerald-300' : uidVerificationStatus[`players.${idx}.uid`].state === 'error' ? 'text-rose-300' : 'text-slate-300'}`}>
                      {uidVerificationStatus[`players.${idx}.uid`].message}
                    </p>
                  )}
                  {checkingFields.has(`players.${idx}.name`) && (
                    <p role="status" className="mt-1 text-[13px] text-slate-300">{t('Checking...')}</p>
                  )}
                </div>
                <div>
                  <input
                    id={`player-${idx}-uid`}
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    value={p.uid}
                    onChange={(e) => updatePlayer(idx, 'uid', e.target.value)}
                    onBlur={() => handleTeamFieldBlur(`players.${idx}.uid`, p.uid)}
                    placeholder={t('Player {index} Free Fire UID (8–12 digits)', { index: idx + 1 })}
                    aria-label={t('Player {index} Free Fire UID', { index: idx + 1 })}
                    aria-invalid={Boolean(visibleError(`players.${idx}.uid`))}
                    aria-describedby={visibleError(`players.${idx}.uid`) ? `player-${idx}-uid-error` : undefined}
                    className={`min-h-11 w-full rounded border bg-arena-900 px-3 py-2 text-sm font-mono text-white outline-none focus:border-volt-400 ${
                      visibleError(`players.${idx}.uid`) ? 'border-rose-500' : 'border-slate-700'
                    }`}
                  />
                  <InlineFieldError id={`player-${idx}-uid`} message={visibleError(`players.${idx}.uid`)} />
                  {checkingFields.has(`players.${idx}.uid`) && (
                    <p role="status" className="mt-1 text-[13px] text-slate-300">{t('Checking...')}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t('Substitute Player (Optional)')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="subName" className="mb-1 block text-xs font-semibold text-slate-300">
                  {t('Substitute IGN')}
                </label>
                <input
                  id="subName"
                  type="text"
                  maxLength={40}
                  value={subName}
                  readOnly
                  aria-invalid={Boolean(visibleError('subName'))}
                  aria-describedby={`subName-help${visibleError('subName') ? ' subName-error' : ''}`}
                  placeholder={t('Substitute in-game name')}
                  className={`min-h-11 w-full rounded border bg-arena-950 px-3 py-2 text-sm text-white outline-none focus:border-volt-400 ${
                    visibleError('subName') ? 'border-rose-500' : 'border-slate-700'
                  }`}
                />
                <p id="subName-help" className="mt-1 text-[13px] leading-snug text-slate-400">
                  {t('Copy the exact in-game name, including symbols, spaces and capital letters.')}
                </p>
                <InlineFieldError id="subName" message={visibleError('subName')} />
                {uidVerificationStatus.subUid && uidVerificationStatus.subUid.uid === subUid && uidVerificationStatus.subUid.message && (
                  <p role="status" className={`mt-1 text-[13px] ${uidVerificationStatus.subUid.state === 'verified' ? 'text-emerald-300' : uidVerificationStatus.subUid.state === 'error' ? 'text-rose-300' : 'text-slate-300'}`}>
                    {uidVerificationStatus.subUid.message}
                  </p>
                )}
                {checkingFields.has('subName') && (
                  <p role="status" className="mt-1 text-[13px] text-slate-300">{t('Checking...')}</p>
                )}
              </div>
              <div>
                <label htmlFor="subUid" className="mb-1 block text-xs font-semibold text-slate-300">
                  {t('Substitute UID')}
                </label>
                <input
                  id="subUid"
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={subUid}
                  onChange={(e) =>
                    handleTeamFieldChange(
                      'subUid',
                      e.target.value.replace(/\D/g, '').slice(0, 12),
                      (value) => {
                        uidVerificationAbortRef.current.subUid?.abort();
                        uidVerificationSequencesRef.current.subUid = (uidVerificationSequencesRef.current.subUid || 0) + 1;
                        setSubName('');
                        setSubUid(value);
                        uidVerificationStatusRef.current.subUid = { uid: value, state: 'idle', message: '' };
                        setUidVerificationStatus((previous) => ({
                          ...previous,
                          subUid: { uid: value, state: 'idle', message: '' },
                        }));
                      }
                    )
                  }
                  onBlur={() => handleTeamFieldBlur('subUid', subUid)}
                  aria-invalid={Boolean(visibleError('subUid'))}
                  aria-describedby={visibleError('subUid') ? 'subUid-error' : undefined}
                  placeholder={t('8–12 digit Free Fire UID')}
                  className={`min-h-11 w-full rounded border bg-arena-950 px-3 py-2 text-sm font-mono text-white outline-none focus:border-volt-400 ${
                    visibleError('subUid') ? 'border-rose-500' : 'border-slate-700'
                  }`}
                />
                <InlineFieldError id="subUid" message={visibleError('subUid')} />
                {checkingFields.has('subUid') && (
                  <p role="status" className="mt-1 text-[13px] text-slate-300">{t('Checking...')}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleReviewRoster}
              disabled={checkingRegistration}
              className="inline-flex min-h-11 items-center gap-2 rounded bg-volt-500 px-6 py-2.5 font-display font-bold uppercase tracking-wider text-white transition-colors hover:bg-volt-400 disabled:cursor-wait disabled:opacity-70"
            >
              {checkingRegistration ? t('Checking Registration...') : t('Review Roster')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          </fieldset>
        </div>
      )}

      {step === 2 && (
        <fieldset disabled={dailyLimitReached} className="contents">
        <div className="space-y-5">
          <div className="space-y-3 rounded border border-zinc-800 bg-arena-950 p-4 text-sm">
            <div className="flex min-w-0 items-start justify-between gap-3">
              <span className="text-zinc-400">{t('Mode:')}</span>
              <span className="break-words text-right font-bold text-volt-400">{mode}</span>
            </div>
            {mode !== 'SOLO' && (
              <div className="flex min-w-0 items-start justify-between gap-3">
                <span className="text-zinc-400">{t('Team Name:')}</span>
                <span className="min-w-0 break-words text-right font-semibold text-white">{teamName || '—'}</span>
              </div>
            )}
            <div className="flex min-w-0 items-start justify-between gap-3">
              <span className="text-zinc-400">{t('Captain & Phone:')}</span>
              <span className="min-w-0 break-words text-right font-semibold text-white">
                {leaderName} ({normalizeBdPhone(leaderPhone) || leaderPhone})
              </span>
            </div>
            <div className="border-t border-zinc-800 pt-2">
              <div className="text-xs uppercase text-zinc-400 mb-1.5">{t('Players')}</div>
              <ul className="space-y-1">
                {activePlayers.map((p, i) => (
                  <li key={i} className="flex min-w-0 flex-col gap-1 text-zinc-200 sm:flex-row sm:items-start sm:justify-between">
                    <span className="min-w-0 break-words">{i + 1}. {p.name || t('Missing IGN')}</span>
                    <span className="break-all font-mono text-xs text-zinc-400">UID: {p.uid || t('Missing')}</span>
                  </li>
                ))}
                {(subName.trim() || subUid.trim()) && (
                  <li className="flex min-w-0 flex-col gap-1 border-t border-zinc-800/70 pt-1 text-zinc-300 sm:flex-row sm:items-start sm:justify-between">
                    <span className="min-w-0 break-words">{t('Substitute:')} {subName}</span>
                    <span className="break-all font-mono text-xs text-zinc-400">UID: {subUid}</span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex min-h-11 items-center gap-1.5 px-4 py-2 text-sm font-semibold text-zinc-300 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              {t('Edit Details')}
            </button>
            <button
              type="button"
              onClick={handleProceedToPayment}
              className="inline-flex min-h-11 items-center gap-2 rounded bg-volt-500 px-6 py-2.5 font-display font-bold uppercase tracking-wider text-white transition-colors hover:bg-volt-400"
            >
              {t('Proceed to Payment')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        </fieldset>
      )}

      {step === 3 && (
        <fieldset disabled={dailyLimitReached} className="contents">
        <PaymentStep
          config={config}
          mode={mode}
          teamName={displayTeam}
          leaderName={leaderName}
          expectedFee={expectedFee}
          paymentMethod={paymentMethod}
          senderPhone={senderPhone}
          transactionId={transactionId}
          error={displayError}
          fieldErrors={fieldErrors}
          touchedFields={touchedFields}
          submitting={submitting}
          rulebookAccepted={rulebookAccepted}
          onRulebookAcceptedChange={(accepted) => {
            setRulebookAccepted(accepted);
            markTouched('rulebookAccepted');
            setFieldIssue(
              'rulebookAccepted',
              accepted ? undefined : createRegistrationIssue('rulebookAccepted', 'RULEBOOK_REQUIRED', locale)
            );
            setError(null);
          }}
          onPaymentMethodChange={(method) => {
            setPaymentMethod(method);
            if (touchedFields.has('paymentMethod')) {
              const nextData = { ...formData, paymentMethod: method };
              setFieldIssue(
                'paymentMethod',
                validatePaymentStep(nextData, locale).find((issue) => issue.field === 'paymentMethod')
              );
            }
          }}
          onSenderPhoneChange={(value) => {
            setSenderPhone(value);
            setFieldIssue('senderPhone');
            if (touchedFields.has('senderPhone')) {
              const nextData = { ...formData, senderPhone: value };
              setFieldIssue('senderPhone', validatePaymentStep(nextData, locale).find((issue) => issue.field === 'senderPhone'));
            }
          }}
          onTransactionIdChange={(value) => {
            setTransactionId(value);
            setFieldIssue('transactionId');
            if (touchedFields.has('transactionId')) {
              const nextData = { ...formData, transactionId: value };
              setFieldIssue('transactionId', validatePaymentStep(nextData, locale).find((issue) => issue.field === 'transactionId'));
            }
          }}
          onPaymentFieldBlur={(field) => {
            markTouched(field);
            const issue = validatePaymentStep(formData, locale).find((candidate) => candidate.field === field);
            setFieldIssue(field, issue);
          }}
          onClearError={() => setError(null)}
          onBack={() => setStep(2)}
          onSubmit={handleSubmit}
        />
        </fieldset>
      )}

      {step === 4 && receipt && (
        <div className="space-y-5">
          <div className="flex items-center gap-3 text-emerald-400">
            <CheckCircle2 className="w-7 h-7 shrink-0" />
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-volt-400">{config.tournamentName}</p>
              <h3 className="font-display text-xl uppercase font-bold text-white">
                {t('Slot Reserved — Payment Pending Review')}
              </h3>
              <p className="text-xs text-zinc-400">{t('Registration ID:')} {receipt.registrationId}</p>
            </div>
          </div>

          <div className="bg-arena-950 border-2 border-trophy-400/60 rounded-lg p-5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-trophy-400">
              {t('Your Private Team Code')}
            </div>
            <div className="flex items-center justify-between gap-3 bg-arena-900 border border-zinc-700 rounded px-4 py-3">
              <code className="font-mono text-xl sm:text-2xl font-bold text-white tracking-wider">
                {receipt.teamCode}
              </code>
              <button
                type="button"
                onClick={copyTeamCode}
                className="inline-flex min-h-11 items-center gap-1.5 rounded bg-volt-500 px-3 py-2 text-xs font-bold uppercase text-white transition-colors hover:bg-volt-400"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? t('Copied!') : t('Copy')}
              </button>
            </div>
            <button
              type="button"
              onClick={downloadReceipt}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded border border-slate-600 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-100 transition-colors hover:border-volt-400 hover:text-white sm:w-auto"
            >
              <FileDown className="h-4 w-4" />
              {t('Download Receipt')}
            </button>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('This code is saved in this browser tab and will remain available after a refresh. It is also available to organizers in the Control Room. Copy it somewhere safe in case you switch devices or close this tab. You need this Team Code and your registered phone number ({phone}) to check approval status and unlock the Room ID & Password.', { phone: receipt.leaderPhone })}
            </p>
            <p className="text-xs text-amber-200">
              {t('The full team PDF will be available from Team Status after the organizer approves your payment.')}
            </p>
          </div>

          {receipt.players && (
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-lg border border-slate-700 bg-arena-950 p-5 space-y-4">
                <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
                  <Users className="h-5 w-5 shrink-0 text-volt-400" />
                  <div>
                    <h4 className="font-display font-bold uppercase tracking-wide text-white">{t('Team registration')}</h4>
                    <p className="text-xs text-slate-400">{receipt.mode} • {receipt.registrationId}</p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div className="col-span-2">
                    <dt className="text-xs uppercase tracking-wide text-slate-400">{t('Team Name')}</dt>
                    <dd className="mt-1 break-words font-semibold text-white">{receipt.teamName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-400">{t('Captain')}</dt>
                    <dd className="mt-1 break-words text-slate-200">{receipt.leaderName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-400">{t('Captain Phone')}</dt>
                    <dd className="mt-1 break-words font-mono text-slate-200">{receipt.leaderPhone}</dd>
                  </div>
                </dl>

                <div className="border-t border-slate-800 pt-3">
                  <h5 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">{t('Starting Roster')}</h5>
                  <ul className="space-y-2">
                    {receipt.players.map((player, index) => (
                      <li key={`${player.uid}-${index}`} className="flex min-w-0 items-center justify-between gap-3 rounded bg-arena-900 px-3 py-2 text-sm">
                        <span className="min-w-0 break-words text-slate-100">{index + 1}. {player.name}</span>
                        <span className="shrink-0 font-mono text-xs text-slate-400">UID {player.uid}</span>
                      </li>
                    ))}
                    {(receipt.subName || receipt.subUid) && (
                      <li className="flex min-w-0 items-center justify-between gap-3 rounded border border-dashed border-slate-700 px-3 py-2 text-sm">
                        <span className="min-w-0 break-words text-slate-300">Substitute: {receipt.subName || '—'}</span>
                        <span className="shrink-0 font-mono text-xs text-slate-400">UID {receipt.subUid || '—'}</span>
                      </li>
                    )}
                  </ul>
                </div>
              </section>

              <section className="rounded-lg border border-slate-700 bg-arena-950 p-5 space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-3">
                    <WalletCards className="h-5 w-5 shrink-0 text-trophy-400" />
                    <div>
                      <h4 className="font-display font-bold uppercase tracking-wide text-white">{t('Payment Claim')}</h4>
                      <p className="text-xs text-slate-400">{t('Submitted for organizer verification')}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                    {t('PENDING')}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-400">{t('Wallet')}</dt>
                    <dd className="mt-1 font-semibold text-slate-100">{receipt.paymentMethod || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-400">{t('Amount')}</dt>
                    <dd className="mt-1 font-semibold text-slate-100">{receipt.amount} BDT</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-400">{t('Sender Phone')}</dt>
                    <dd className="mt-1 break-words font-mono text-slate-200">{receipt.senderPhone || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-400">{t('Transaction ID')}</dt>
                    <dd className="mt-1 break-all font-mono text-slate-200">{receipt.transactionId || '—'}</dd>
                  </div>
                </dl>

                <div className="flex items-start gap-2 border-t border-slate-800 pt-3 text-xs leading-relaxed text-slate-400">
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <p>{t('Your payment claim is not approved yet. Room credentials stay locked until an organizer approves payment and the release time arrives.')}</p>
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
