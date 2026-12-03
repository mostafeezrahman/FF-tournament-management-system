import { GameMode, PaymentMethod, PlayerEntry } from './types';

export function normalizeBdPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, '');
  if (/^01[3-9]\d{8}$/.test(digits)) return digits;
  if (/^8801[3-9]\d{8}$/.test(digits)) return '0' + digits.slice(3);
  if (/^1[3-9]\d{8}$/.test(digits)) return '0' + digits;
  return null;
}

export function isValidFreeFireUid(raw: string): boolean {
  return /^\d{8,12}$/.test(raw.trim());
}

export function isValidTrxId(raw: string): boolean {
  return /^[A-Za-z0-9]{6,20}$/.test(raw.trim());
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/images/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface RegistrationSubmission {
  mode: GameMode;
  teamName: string;
  leaderName: string;
  leaderPhone: string;
  players: PlayerEntry[];
  subName?: string;
  subUid?: string;
  paymentMethod: PaymentMethod;
  senderPhone: string;
  transactionId: string;
  amount: number;
}

export function validateSubstitutePlayer(name: string, uid: string, players: PlayerEntry[]): string | null {
  const cleanName = name.trim();
  const cleanUid = uid.trim();

  if (cleanName.length < 2 || cleanName.length > 40) {
    return 'Substitute name must be between 2 and 40 characters.';
  }
  if (!isValidFreeFireUid(cleanUid)) {
    return 'Substitute Free Fire UID must be 8–12 digits.';
  }
  if (players.some((player) => player.uid.trim() === cleanUid)) {
    return 'Substitute UID cannot match a starting player UID.';
  }
  return null;
}

export function validateRegistrationPayload(data: RegistrationSubmission): string | null {
  if (!['SOLO', 'DUO', 'SQUAD'].includes(data.mode)) {
    return 'Select a valid tournament mode.';
  }
  if (!data.leaderName || data.leaderName.trim().length < 2 || data.leaderName.trim().length > 40) {
    return 'Leader name must be between 2 and 40 characters.';
  }
  if (!normalizeBdPhone(data.leaderPhone)) {
    return 'Enter a valid 11-digit Bangladesh mobile number (013–019).';
  }
  if ((data.mode === 'DUO' || data.mode === 'SQUAD') && (!data.teamName || data.teamName.trim().length < 2)) {
    return 'Team name is required for Duo and Squad modes.';
  }

  const expectedCount = data.mode === 'SOLO' ? 1 : data.mode === 'DUO' ? 2 : 4;
  if (!Array.isArray(data.players) || data.players.length !== expectedCount) {
    return `${data.mode} requires ${expectedCount} player(s).`;
  }

  const seenUids = new Set<string>();
  for (let i = 0; i < data.players.length; i++) {
    const p = data.players[i];
    if (!p.name || p.name.trim().length < 2 || p.name.trim().length > 40) {
      return `Player ${i + 1} in-game name must be 2–40 characters.`;
    }
    if (!isValidFreeFireUid(p.uid)) {
      return `Player ${i + 1} Free Fire UID must be 8–12 digits.`;
    }
    if (seenUids.has(p.uid.trim())) {
      return 'Duplicate Free Fire UIDs are not allowed on the same team.';
    }
    seenUids.add(p.uid.trim());
  }

  const subName = data.subName || '';
  const subUid = data.subUid || '';
  if (subName.trim() || subUid.trim()) {
    const substituteError = validateSubstitutePlayer(subName, subUid, data.players);
    if (substituteError) return substituteError;
  }

  if (data.paymentMethod !== 'BKASH' && data.paymentMethod !== 'NAGAD') {
    return 'Select bKash or Nagad as the payment method.';
  }
  if (!normalizeBdPhone(data.senderPhone)) {
    return 'Enter a valid 11-digit sender bKash/Nagad phone number.';
  }
  if (!isValidTrxId(data.transactionId)) {
    return 'Transaction ID must be 6–20 alphanumeric characters.';
  }
  if (typeof data.amount !== 'number' || data.amount < 0) {
    return 'Invalid entry fee amount.';
  }

  return null;
}
