export type GameMode = 'SOLO' | 'DUO' | 'SQUAD';
export type RegistrationState = 'OPEN' | 'CLOSED' | 'SETUP';
export type PaymentMethod = 'BKASH' | 'NAGAD';
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type NewsCategory = 'Announcement' | 'Result' | 'Live';
export type TimelineCategory = 'registration' | 'payment' | 'team' | 'match' | 'results' | 'other';
export type TimelineStatus = 'done' | 'live' | 'upcoming' | 'cancelled';

export interface TimelineEvent {
  id: string;
  title: string;
  description: string;
  startAt: string;
  endAt?: string;
  category: TimelineCategory;
  statusMode: 'auto' | 'manual';
  manualStatus: TimelineStatus;
  isVisible: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface NewsPost {
  id: string;
  title: string;
  titleBn?: string;
  description: string;
  descriptionBn?: string;
  url: string;
  image: string;
  category: NewsCategory;
  pinned: boolean;
  isNew: boolean;
  hidden?: boolean;
  publishAt: string;
  expireAt: string;
  createdAt: string;
}

export function normalizeTournamentName(name?: string): string {
  const normalized = String(name || '').trim();
  if (!normalized) {
    return 'Baliadangi BOOYAH Cup R1';
  }
  return normalized;
}

export function normalizeWalletNumber(raw?: string): string {
  const number = String(raw || '').trim();
  const digits = number.replace(/[^\d]/g, '');

  if (/^8801[3-9]\d{8}$/.test(digits)) return `0${digits.slice(3)}`;
  if (/^1[3-9]\d{8}$/.test(digits)) return `0${digits}`;
  if (/^01[3-9]\d{8}$/.test(digits)) return digits;
  return number;
}

export interface PublicTournamentConfig {
  tournamentName: string;
  organizerName: string;
  description: string;
  registrationStatus: RegistrationState;
  tournamentStartIso: string;
  tournamentEndIso: string;
  timelineEvents?: TimelineEvent[];
  enabledModes: GameMode[];
  fees: Record<GameMode, number>;
  maxSlots: Record<GameMode, number>;
  registeredCounts: Record<GameMode, number>;
  dailyRegistrations?: Partial<Record<GameMode, {
    limit: number;
    count: number;
    reached: boolean;
  }>>;
  dailyRegistrationReopenAt: string;
  serverTime: string;
  prizePool: string;
  bkashNumber: string;
  nagadNumber: string;
  paymentInstructions: string;
  rulesText: string;
  rulesTextBn?: string;
  contactInfo: string;
  announcement: string;
  announcementBn?: string;
  paymentInstructionsBn?: string;
  heroBannerUrl: string;
  eventLogoUrl: string;
  newsPosts?: NewsPost[];
  newsTickerText?: string;
  newsTickerTextBn?: string;
}

export interface PlayerEntry {
  name: string;
  uid: string;
}

export interface StatusLookupResult {
  teamCode: string;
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
    senderPhone: string;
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
