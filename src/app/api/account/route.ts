import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript } from '@/lib/appsScript';
import { publishPublicLeaderboardUpdate } from '@/lib/leaderboardRealtimeServer';
import {
  ACCOUNT_COOKIE_NAME,
  getAccountTokenFromCookies,
  setAccountSessionCookie,
} from '@/lib/account/server';

export const runtime = 'nodejs';

const PASSWORD_HASH_BYTES = 32;
const SCRYPT_OPTIONS = { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

type AccountAction =
  | 'getSession' | 'signUp' | 'signIn' | 'signOut' | 'getProfile' | 'saveProfile'
  | 'listTeams' | 'saveTeam' | 'deleteTeam' | 'listRegistrations' | 'updateRegistrationRoster' | 'listHistory'
  | 'listSessions' | 'signOutOtherDevices' | 'changePassword' | 'deleteAccount'
  | 'requestPasswordReset' | 'resetPassword';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function jsonError(error: string, status: number): NextResponse {
  return NextResponse.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 128;
}

function derivePassword(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, PASSWORD_HASH_BYTES, SCRYPT_OPTIONS, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

async function passwordRecord(password: string) {
  const salt = randomBytes(16);
  const hash = await derivePassword(password, salt);
  return { passwordSalt: salt.toString('hex'), passwordHash: hash.toString('hex') };
}

function clientIp(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 100) || 'unknown';
}

function deviceName(userAgent: string): string {
  const browser = /Firefox/i.test(userAgent) ? 'Firefox'
    : /Edg/i.test(userAgent) ? 'Edge'
      : /Chrome/i.test(userAgent) ? 'Chrome'
        : /Safari/i.test(userAgent) ? 'Safari'
          : 'Browser';
  const platform = /Android/i.test(userAgent) ? 'Android'
    : /iPhone|iPad/i.test(userAgent) ? 'iOS'
      : /Windows/i.test(userAgent) ? 'Windows'
        : /Macintosh|Mac OS/i.test(userAgent) ? 'macOS'
          : /Linux/i.test(userAgent) ? 'Linux'
            : 'Device';
  return `${platform} · ${browser}`;
}

async function passwordAttemptGate(
  request: NextRequest,
  type: 'login' | 'signup',
): Promise<NextResponse | null> {
  const result = await callAppsScript(
    'account.checkAuthAttempt',
    { type },
    { clientIp: clientIp(request) },
  );
  if (result.ok) return null;
  const limited = /too many requests/i.test(result.error || '');
  return jsonError(
    result.error || 'Account authentication is temporarily unavailable.',
    limited ? 429 : 502,
  );
}

function sameOriginRequest(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      if (new URL(origin).origin !== request.nextUrl.origin) return false;
    } catch {
      return false;
    }
  }
  const fetchSite = request.headers.get('sec-fetch-site');
  return fetchSite !== 'cross-site';
}

async function createSession(
  user: { userId: string; email: string; fullName: string },
  provider: 'Google' | 'Email',
  request: NextRequest,
): Promise<{ sessionToken: string; session: typeof user & { provider: 'Google' | 'Email' } } | null> {
  const sessionToken = randomBytes(32).toString('hex');
  const result = await callAppsScript<typeof user & { provider: 'Google' | 'Email' }>(
    'account.createSession',
    {
      userId: user.userId,
      sessionHash: createHash('sha256').update(sessionToken).digest('hex'),
      provider,
      device: deviceName(request.headers.get('user-agent') || ''),
      location: 'Unknown location',
    },
    { clientIp: clientIp(request) },
  );
  if (!result.ok || !result.data) return null;
  return { sessionToken, session: result.data };
}

async function establishCookieResponse(
  sessionToken: string,
  session: { userId: string; email: string; fullName: string; provider: 'Google' | 'Email' },
): Promise<NextResponse> {
  if (process.env.NODE_ENV === 'production' && !process.env.COOKIE_SIGNING_SECRET?.trim()) {
    return jsonError('Server authentication is not configured.', 503);
  }
  const response = NextResponse.json(
    { ok: true, data: session },
    { headers: { 'Cache-Control': 'no-store' } },
  );
  setAccountSessionCookie(response, sessionToken);
  return response;
}

async function handleSignUp(payload: Record<string, unknown>, request: NextRequest): Promise<NextResponse> {
  if (process.env.NODE_ENV === 'production' && !process.env.COOKIE_SIGNING_SECRET?.trim()) {
    return jsonError('Server authentication is not configured.', 503);
  }
  const fullName = typeof payload.fullName === 'string' ? payload.fullName.trim().replace(/\s+/g, ' ') : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';
  if (fullName.length < 2 || fullName.length > 60 || !isValidEmail(email) || !isValidPassword(password)) {
    return jsonError('Enter a valid name, email, and password of at least 8 characters.', 400);
  }
  const gateError = await passwordAttemptGate(request, 'signup');
  if (gateError) return gateError;
  const credentials = await passwordRecord(password);
  const user = await callAppsScript<{ userId: string; email: string; fullName: string }>(
    'account.createEmailUser',
    { userId: randomUUID(), fullName, email, ...credentials },
    { clientIp: clientIp(request) },
  );
  if (!user.ok || !user.data) {
    return jsonError(user.error || 'Unable to create the account.', user.error?.includes('already exists') ? 409 : 502);
  }
  const created = await createSession(user.data, 'Email', request);
  if (!created) return jsonError('Account was created, but a session could not be established. Please sign in.', 502);
  return establishCookieResponse(created.sessionToken, created.session);
}

async function handleSignIn(payload: Record<string, unknown>, request: NextRequest): Promise<NextResponse> {
  if (process.env.NODE_ENV === 'production' && !process.env.COOKIE_SIGNING_SECRET?.trim()) {
    return jsonError('Server authentication is not configured.', 503);
  }
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';
  if (!isValidEmail(email) || !password || password.length > 128) {
    return jsonError('Email or password is incorrect.', 401);
  }
  const gateError = await passwordAttemptGate(request, 'login');
  if (gateError) return gateError;
  const lookup = await callAppsScript<{
    userId: string;
    email: string;
    fullName: string;
    passwordHash: string;
    passwordSalt: string;
  } | null>(
    'account.getCredentials',
    { email },
    { clientIp: clientIp(request) },
  );
  const user = lookup.ok ? lookup.data : null;
  const salt = user?.passwordSalt && /^[a-f0-9]{32,64}$/i.test(user.passwordSalt)
    ? Buffer.from(user.passwordSalt, 'hex')
    : Buffer.alloc(16, 0x5a);
  const expectedHash = user?.passwordHash && /^[a-f0-9]{64}$/i.test(user.passwordHash)
    ? Buffer.from(user.passwordHash, 'hex')
    : Buffer.alloc(PASSWORD_HASH_BYTES, 0xa5);
  const actualHash = await derivePassword(password, salt);
  const matches = timingSafeEqual(actualHash, expectedHash);
  if (!user || !matches) return jsonError('Email or password is incorrect.', lookup.ok ? 401 : 502);

  const created = await createSession(user, 'Email', request);
  if (!created) return jsonError('Unable to establish an account session.', 502);
  return establishCookieResponse(created.sessionToken, created.session);
}

async function handleChangePassword(
  payload: Record<string, unknown>,
  request: NextRequest,
  sessionToken: string,
): Promise<NextResponse> {
  const currentPassword = typeof payload.currentPassword === 'string' ? payload.currentPassword : '';
  const nextPassword = typeof payload.nextPassword === 'string' ? payload.nextPassword : '';
  if (!isValidPassword(nextPassword)) return jsonError('New password must be 8 to 128 characters.', 400);
  const session = await callAppsScript<{ session: { userId: string } | null }>(
    'account.getSession',
    {},
    { sessionToken },
  );
  if (!session.ok || !session.data?.session) return jsonError('Authentication required.', 401);
  const credentials = await callAppsScript<{
    userId: string;
    passwordHash: string;
    passwordSalt: string;
  } | null>(
    'account.getCredentials',
    { userId: session.data.session.userId },
    { clientIp: clientIp(request) },
  );
  if (!credentials.ok || !credentials.data) return jsonError('Account credentials could not be verified.', 502);
  const stored = credentials.data;
  if (stored.passwordHash) {
    const salt = Buffer.from(stored.passwordSalt, 'hex');
    const expected = Buffer.from(stored.passwordHash, 'hex');
    const actual = await derivePassword(currentPassword, salt);
    if (expected.length !== actual.length || !timingSafeEqual(actual, expected)) {
      return jsonError('Your current password is incorrect.', 400);
    }
  } else if (currentPassword) {
    return jsonError('Your current password is incorrect.', 400);
  }
  const updated = await callAppsScript(
    'account.updatePassword',
    await passwordRecord(nextPassword),
    { sessionToken },
  );
  if (!updated.ok) return jsonError(updated.error || 'Unable to update the password.', 502);
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!sameOriginRequest(request)) return jsonError('Cross-origin account request rejected.', 403);
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body) || !isRecord(body.payload) || typeof body.action !== 'string') {
    return jsonError('Malformed account request.', 400);
  }
  const action = body.action as AccountAction;
  const payload = body.payload;
  const allowed: AccountAction[] = [
    'getSession', 'signUp', 'signIn', 'signOut', 'getProfile', 'saveProfile',
    'listTeams', 'saveTeam', 'deleteTeam', 'listRegistrations', 'updateRegistrationRoster', 'listHistory',
    'listSessions', 'signOutOtherDevices', 'changePassword', 'deleteAccount',
    'requestPasswordReset', 'resetPassword',
  ];
  if (!allowed.includes(action)) return jsonError('Unsupported account action.', 400);

  if (action === 'signUp') return handleSignUp(payload, request);
  if (action === 'signIn') return handleSignIn(payload, request);

  if (action === 'requestPasswordReset') {
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const baseUrl = process.env.ACCOUNT_APP_URL?.trim().replace(/\/+$/, '');
    if (!isValidEmail(email)) return jsonError('Enter a valid email address.', 400);
    if (!baseUrl || (!baseUrl.startsWith('https://') && process.env.NODE_ENV === 'production')) {
      return jsonError('Password reset email is not configured.', 503);
    }
    const token = randomBytes(32).toString('hex');
    const result = await callAppsScript(
      'account.requestPasswordReset',
      {
        email,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        resetUrl: `${baseUrl}/reset-password?token=${token}`,
      },
      { clientIp: clientIp(request) },
    );
    if (!result.ok) return jsonError(result.error || 'Unable to request a password reset.', 502);
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  }

  if (action === 'resetPassword') {
    const token = typeof payload.token === 'string' ? payload.token : '';
    const password = typeof payload.password === 'string' ? payload.password : '';
    if (!/^[a-f0-9]{64}$/i.test(token) || !isValidPassword(password)) {
      return jsonError('Reset link or password is invalid.', 400);
    }
    const result = await callAppsScript(
      'account.resetPassword',
      {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        ...await passwordRecord(password),
      },
      { clientIp: clientIp(request) },
    );
    if (!result.ok) return jsonError(result.error || 'Unable to reset the password.', 400);
    const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    response.cookies.delete(ACCOUNT_COOKIE_NAME);
    return response;
  }

  const sessionToken = await getAccountTokenFromCookies();
  if (!sessionToken) {
    if (action === 'getSession') {
      return NextResponse.json({ ok: true, data: { session: null } }, { headers: { 'Cache-Control': 'no-store' } });
    }
    return jsonError('Authentication required.', 401);
  }

  if (action === 'getSession') {
    const result = await callAppsScript<{ session: unknown | null }>(
      'account.getSession',
      {},
      { sessionToken },
    );
    if (!result.ok) return jsonError(result.error || 'Unable to load the account session.', 502);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  }

  if (action === 'changePassword') return handleChangePassword(payload, request, sessionToken);

  const backendAction: Record<Exclude<AccountAction,
    'getSession' | 'signUp' | 'signIn' | 'changePassword' | 'requestPasswordReset' | 'resetPassword'>, string> = {
    signOut: 'account.signOut',
    getProfile: 'account.getProfile',
    saveProfile: 'account.saveProfile',
    listTeams: 'account.listTeams',
    saveTeam: 'account.saveTeam',
    deleteTeam: 'account.deleteTeam',
    listRegistrations: 'account.listRegistrations',
    updateRegistrationRoster: 'account.updateRegistrationRoster',
    listHistory: 'account.listHistory',
    listSessions: 'account.listSessions',
    signOutOtherDevices: 'account.signOutOtherDevices',
    deleteAccount: 'account.delete',
  };
  const result = await callAppsScript(
    backendAction[action as keyof typeof backendAction],
    payload,
    { sessionToken, clientIp: clientIp(request) },
  );
  if (!result.ok) return jsonError(result.error || 'Account request failed.', 502);
  if (action === 'updateRegistrationRoster' || action === 'saveTeam') {
    await publishPublicLeaderboardUpdate();
  }
  const response = NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  if (action === 'signOut' || action === 'deleteAccount') {
    response.cookies.delete(ACCOUNT_COOKIE_NAME);
  }
  return response;
}
