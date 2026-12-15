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
  kills?: number;
}

export interface AccountTeam {
  id: string;
  name: string;
  leaderName: string;
  leaderUid: string;
  leaderKills?: number;
  players: TeamPlayer[];
  substitute: TeamPlayer | null;
}

export interface TeamInput {
  id?: string;
  name: string;
  leaderName: string;
  leaderUid: string;
  leaderKills: number;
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
  rejectionReason?: string;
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

const ACCOUNT_CACHE_TTL_MS = 30_000;
const ACCOUNT_CACHE_ACTIONS = ['getSession', 'getProfile', 'listTeams', 'listRegistrations', 'listSessions'];
const accountCache = new Map<string, { value: unknown; expiresAt: number }>();
const accountRequests = new Map<string, Promise<unknown>>();
const accountCacheVersions = new Map<string, number>();

function accountCacheKey(action: string): string {
  return `${action}:${accountCacheVersions.get(action) ?? 0}`;
}

export function clearAccountCache(actions: readonly string[] = ACCOUNT_CACHE_ACTIONS): void {
  actions.forEach((action) => {
    const key = accountCacheKey(action);
    accountCache.delete(key);
    accountRequests.delete(key);
    accountCacheVersions.set(action, (accountCacheVersions.get(action) ?? 0) + 1);
  });
}

function cacheAccountResponse(action: string, value: unknown): void {
  accountCache.set(accountCacheKey(action), {
    value,
    expiresAt: Date.now() + ACCOUNT_CACHE_TTL_MS,
  });
}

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

async function requestCached<T>(action: string): Promise<T> {
  const key = accountCacheKey(action);
  const cached = accountCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value as T;
  if (cached) accountCache.delete(key);

  const pending = accountRequests.get(key);
  if (pending) return pending as Promise<T>;

  const requestPromise = request<T>(action)
    .then((value) => {
      if (accountCacheKey(action) === key) cacheAccountResponse(action, value);
      return value;
    })
    .finally(() => {
      accountRequests.delete(key);
    });
  accountRequests.set(key, requestPromise);
  return requestPromise;
}

export function getSession(): Promise<AccountSession | null> {
  return requestCached<{ session: AccountSession | null }>('getSession')
    .then((result) => result.session);
}

export async function signUpWithEmail(
  fullName: string,
  email: string,
  password: string,
): Promise<AccountSession> {
  const session = await request<AccountSession>('signUp', { fullName, email, password });
  clearAccountCache();
  cacheAccountResponse('getSession', { session });
  return session;
}

export async function signInWithEmail(email: string, password: string): Promise<AccountSession> {
  const session = await request<AccountSession>('signIn', { email, password });
  clearAccountCache();
  cacheAccountResponse('getSession', { session });
  return session;
}

export async function signOut(): Promise<void> {
  await request('signOut');
  clearAccountCache();
}

export async function getProfile(): Promise<AccountProfile> {
  return requestCached('getProfile');
}

export async function saveProfile(
  profile: Pick<AccountProfile, 'fullName' | 'phone' | 'ign' | 'uid'>,
): Promise<AccountProfile> {
  const saved = await request<AccountProfile>('saveProfile', profile);
  clearAccountCache(['getSession', 'getProfile']);
  cacheAccountResponse('getProfile', saved);
  return saved;
}

export async function listTeams(): Promise<AccountTeam[]> {
  return requestCached('listTeams');
}

export async function saveTeam(input: TeamInput): Promise<AccountTeam> {
  const saved = await request<AccountTeam>('saveTeam', {
    id: input.id,
    name: input.name,
    leaderName: input.leaderName,
    leaderUid: input.leaderUid,
    leaderKills: input.leaderKills,
    players: input.players,
    substitute: input.substitute,
  });
  clearAccountCache(['listTeams', 'listRegistrations']);
  return saved;
}

export async function deleteTeam(teamId: string): Promise<void> {
  await request('deleteTeam', { teamId });
  clearAccountCache(['listTeams']);
}

export async function listRegistrations(): Promise<AccountRegistration[]> {
  return requestCached('listRegistrations');
}

export async function updateRegistrationRoster(
  registrationId: string,
  players: Pick<TeamPlayer, 'name' | 'uid'>[],
): Promise<{ id: string; players: TeamPlayer[] }> {
  const updated = await request<{ id: string; players: TeamPlayer[] }>('updateRegistrationRoster', {
    registrationId,
    players,
  });
  clearAccountCache(['listRegistrations']);
  return updated;
}

export async function listHistory(): Promise<AccountHistoryEvent[]> {
  return request('listHistory');
}

export async function listSessions(): Promise<AccountDeviceSession[]> {
  return requestCached('listSessions');
}

export async function signOutOtherDevices(): Promise<AccountDeviceSession[]> {
  const sessions = await request<AccountDeviceSession[]>('signOutOtherDevices');
  clearAccountCache(['listSessions']);
  cacheAccountResponse('listSessions', sessions);
  return sessions;
}

export async function changePassword(currentPassword: string, nextPassword: string): Promise<void> {
  await request('changePassword', { currentPassword, nextPassword });
  clearAccountCache(['getProfile']);
}

export async function deleteAccount(typedName: string): Promise<void> {
  await request('deleteAccount', { typedName });
  clearAccountCache();
}

export async function requestPasswordReset(email: string): Promise<void> {
  await request('requestPasswordReset', { email });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  await request('resetPassword', { token, password });
  clearAccountCache();
}

export async function prefetchAccountData(): Promise<void> {
  await Promise.allSettled([
    getSession(),
    getProfile(),
    listTeams(),
    listRegistrations(),
    listSessions(),
  ]);
}
