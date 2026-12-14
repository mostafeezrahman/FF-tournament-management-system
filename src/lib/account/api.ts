export type AccountProvider = 'Google' | 'Email';
export type PaymentStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'NONE';
export type RegistrationStatus = 'ACTIVE' | 'WAITLISTED' | 'COMPLETED' | 'CANCELLED';
export type AccountPageKey =
  | 'signup' | 'signin' | 'reset-password' | 'profile' | 'team'
  | 'tournaments' | 'settings';

export interface AccountProfile {
  fullName: string;
  email: string;
  phone: string;
  ign: string;
  uid: string;
  verified: boolean;
  signInMethod: AccountProvider;
  googleLinked: boolean;
  passwordSet: boolean;
}

export interface AccountSession {
  userId: string;
  email: string;
  fullName: string;
  provider: AccountProvider;
}

export interface TeamPlayer {
  name: string;
  uid: string;
}

export interface AccountTeam {
  id: string;
  name: string;
  leaderName: string;
  leaderUid: string;
  players: TeamPlayer[];
  substitute: TeamPlayer | null;
}

export interface TeamInput {
  id?: string;
  name: string;
  leaderName: string;
  leaderUid: string;
  players: TeamPlayer[];
  substitute: TeamPlayer | null;
}

export interface AccountRegistration {
  id: string;
  tournament: string;
  mode: 'SOLO' | 'DUO' | 'SQUAD';
  team: string;
  leaderName?: string;
  players?: TeamPlayer[];
  substitute?: TeamPlayer | null;
  registrationStatus: RegistrationStatus;
  paymentStatus: PaymentStatus;
  nextMatch: string;
  totalPoints: number;
  accountLabel?: string;
}

export interface AccountHistoryEvent {
  id: string;
  title: string;
  detail: string;
  date: string;
}

export interface AccountDeviceSession {
  id: string;
  device: string;
  location: string;
  lastActive: string;
  current: boolean;
}

export interface AccountSnapshot {
  session: AccountSession | null;
  profile: AccountProfile | null;
  teams: AccountTeam[];
  registrations: AccountRegistration[];
  history: AccountHistoryEvent[];
  sessions: AccountDeviceSession[];
}

let sessionRequest: Promise<AccountSession | null> | null = null;

async function request<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch('/api/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    cache: 'no-store',
    body: JSON.stringify({ action, payload }),
  });
  const result = await response.json() as { ok?: boolean; data?: T; error?: string };
  if (!response.ok || !result.ok) {
    throw new Error(result.error || 'Account request failed.');
  }
  return result.data as T;
}

export function getSession(): Promise<AccountSession | null> {
  if (!sessionRequest) {
    sessionRequest = request<{ session: AccountSession | null }>('getSession')
      .then((result) => result.session)
      .finally(() => {
        sessionRequest = null;
      });
  }
  return sessionRequest;
}

export async function signUpWithEmail(
  fullName: string,
  email: string,
  password: string,
): Promise<AccountSession> {
  return request('signUp', { fullName, email, password });
}

export async function signInWithEmail(email: string, password: string): Promise<AccountSession> {
  return request('signIn', { email, password });
}

export async function signOut(): Promise<void> {
  await request('signOut');
}

export async function getProfile(): Promise<AccountProfile> {
  return request('getProfile');
}

export async function saveProfile(
  profile: Pick<AccountProfile, 'fullName' | 'phone' | 'ign' | 'uid'>,
): Promise<AccountProfile> {
  return request('saveProfile', profile);
}

export async function listTeams(): Promise<AccountTeam[]> {
  return request('listTeams');
}

export async function saveTeam(input: TeamInput): Promise<AccountTeam> {
  return request('saveTeam', {
    id: input.id,
    name: input.name,
    leaderName: input.leaderName,
    leaderUid: input.leaderUid,
    players: input.players,
    substitute: input.substitute,
  });
}

export async function deleteTeam(teamId: string): Promise<void> {
  await request('deleteTeam', { teamId });
}

export async function listRegistrations(): Promise<AccountRegistration[]> {
  return request('listRegistrations');
}

export async function listHistory(): Promise<AccountHistoryEvent[]> {
  return request('listHistory');
}

export async function listSessions(): Promise<AccountDeviceSession[]> {
  return request('listSessions');
}

export async function signOutOtherDevices(): Promise<AccountDeviceSession[]> {
  return request('signOutOtherDevices');
}

export async function changePassword(currentPassword: string, nextPassword: string): Promise<void> {
  await request('changePassword', { currentPassword, nextPassword });
}

export async function deleteAccount(typedName: string): Promise<void> {
  await request('deleteAccount', { typedName });
}

export async function requestPasswordReset(email: string): Promise<void> {
  await request('requestPasswordReset', { email });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  await request('resetPassword', { token, password });
}
