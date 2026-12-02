export type GameMode = 'SOLO' | 'DUO' | 'SQUAD';
export type RegistrationState = 'OPEN';
export type PaymentMethod = 'BKASH' | 'NAGAD';
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export function normalizeTournamentName(name?: string): string {
  const normalized = String(name || '').trim();
  if (!normalized || /\bdhaka\b.*\bcommunity\b.*\bclash\b.*\bs1\b/i.test(normalized)) {
    return 'Baliadangi BOOYAH Cup R1';
  }
  return normalized;
}

export interface PublicTournamentConfig {
  tournamentName: string;
  organizerName: string;
  description: string;
  registrationStatus: RegistrationState;
  tournamentStartIso: string;
  enabledModes: GameMode[];
  fees: Record<GameMode, number>;
  maxSlots: Record<GameMode, number>;
  registeredCounts: Record<GameMode, number>;
  prizePool: string;
  bkashNumber: string;
  nagadNumber: string;
  paymentInstructions: string;
  rulesText: string;
  contactInfo: string;
  announcement: string;
  heroBannerUrl: string;
  eventLogoUrl: string;
}

export interface PlayerEntry {
  name: string;
  uid: string;
}

export interface StatusLookupResult {
  registrationId: string;
  mode: GameMode;
  teamName: string;
  leaderName: string;
  leaderPhone: string;
  players: PlayerEntry[];
  subName: string;
  subUid: string;
  createdTime: string;
  payment: {
    paymentId: string;
    method: PaymentMethod;
    transactionId: string;
    amount: number;
    status: PaymentStatus;
    rejectionReason: string;
  };
  roomState: {
    canReveal: boolean;
    releaseTime: string;
    tournamentName: string;
  };
}
