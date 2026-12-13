import type { GameMode, PaymentMethod, PlayerEntry } from './types';
import {
  createRegistrationIssue,
  validatePaymentStep,
  validateTeamStep,
  type RegistrationIssue,
} from './validation/registration';

export { isRegistrationTransactionId as isValidTrxId } from './validation/registration';

export function normalizeBdPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, '');
  if (/^01[3-9]\d{8}$/.test(digits)) return digits;
  if (/^8801[3-9]\d{8}$/.test(digits)) return '0' + digits.slice(3);
  if (/^1[3-9]\d{8}$/.test(digits)) return '0' + digits;
  return null;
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
  rulebookAccepted: boolean;
}

export function validateRegistrationPayload(data: RegistrationSubmission): RegistrationIssue[] {
  const formData = {
    ...data,
    subName: data.subName || '',
    subUid: data.subUid || '',
  };
  const issues = [
    ...validateTeamStep(formData, 'en'),
    ...validatePaymentStep(formData, 'en'),
  ];

  if (!Number.isFinite(data.amount) || data.amount < 0) {
    issues.push(createRegistrationIssue('amount', 'AMOUNT_MISMATCH', 'en'));
  }

  return issues;
}
