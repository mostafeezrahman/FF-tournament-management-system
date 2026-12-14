import {
  createHash,
  createPublicKey,
  randomBytes,
  randomUUID,
  timingSafeEqual,
  verify as verifySignature,
} from 'node:crypto';
import type { JsonWebKey as CryptoJsonWebKey } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { callAppsScript, signSessionCookie, verifyAndExtractSessionCookie } from '@/lib/appsScript';
import { ACCOUNT_COOKIE_NAME, ACCOUNT_SESSION_SECONDS } from '@/lib/account/server';
import { safeAccountReturnPath } from '@/lib/account/returnTo';

export const runtime = 'nodejs';

const STATE_COOKIE = 'bbc_google_oauth_state';
const GOOGLE_KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

interface GoogleIdClaims {
  iss?: string;
  aud?: string | string[];
  azp?: string;
  sub?: string;
  exp?: number;
  iat?: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
}

type GoogleJwk = CryptoJsonWebKey & { kid?: string; kty?: string };

let cachedGoogleKeys: { expiresAt: number; keys: GoogleJwk[] } | null = null;

function configuredUrls(request: NextRequest): { redirectUri: string; appBaseUrl: string } | null {
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim();
  const appBaseUrl = (process.env.ACCOUNT_APP_URL?.trim() || (
    process.env.NODE_ENV === 'production' ? '' : request.nextUrl.origin
  )).replace(/\/+$/, '');
  if (!redirectUri || !appBaseUrl) return null;
  try {
    const redirect = new URL(redirectUri);
    const app = new URL(appBaseUrl);
    const validProtocol = (url: URL) => url.protocol === 'https:' ||
      (process.env.NODE_ENV !== 'production' && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname));
    if (!validProtocol(redirect) || !validProtocol(app)) return null;
    return { redirectUri: redirect.href, appBaseUrl: app.origin };
  } catch {
    return null;
  }
}

function redirectTo(request: NextRequest, pathname: string, message?: string): NextResponse {
  const baseUrl = configuredUrls(request)?.appBaseUrl || request.nextUrl.origin;
  const destination = new URL(pathname, baseUrl);
  if (message) destination.searchParams.set('message', message);
  return NextResponse.redirect(destination);
}

function setStateCookie(response: NextResponse, value: string): void {
  response.cookies.set(STATE_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/account/google',
    maxAge: 600,
  });
}

function clearStateCookie(response: NextResponse): void {
  response.cookies.set(STATE_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/account/google',
    maxAge: 0,
  });
}

function parseJsonSegment(segment: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

async function getGoogleKeys(): Promise<GoogleJwk[]> {
  if (cachedGoogleKeys && cachedGoogleKeys.expiresAt > Date.now()) return cachedGoogleKeys.keys;
  const response = await fetch(GOOGLE_KEYS_URL, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error('Unable to load Google signing keys.');
  const result = await response.json() as { keys?: GoogleJwk[] };
  if (!Array.isArray(result.keys)) throw new Error('Google signing keys response was invalid.');
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAge = Number(cacheControl.match(/max-age=(\d+)/i)?.[1] || 300);
  cachedGoogleKeys = { keys: result.keys, expiresAt: Date.now() + Math.min(maxAge, 3600) * 1000 };
  return result.keys;
}

async function verifyGoogleIdToken(
  token: string,
  expectedNonce: string,
  clientId: string,
): Promise<{ email: string; fullName: string } | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const header = parseJsonSegment(parts[0]);
  const claims = parseJsonSegment(parts[1]) as GoogleIdClaims | null;
  if (!header || !claims || header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
  const keys = await getGoogleKeys();
  const jwk = keys.find((key) => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk) return null;
  const signature = Buffer.from(parts[2], 'base64url');
  const validSignature = verifySignature(
    'RSA-SHA256',
    Buffer.from(`${parts[0]}.${parts[1]}`),
    createPublicKey({ key: jwk, format: 'jwk' }),
    signature,
  );
  const nowSeconds = Math.floor(Date.now() / 1000);
  const audienceMatches = Array.isArray(claims.aud)
    ? claims.aud.includes(clientId) && claims.azp === clientId
    : claims.aud === clientId;
  const emailVerified = claims.email_verified === true || claims.email_verified === 'true';
  if (
    !validSignature ||
    !audienceMatches ||
    !['accounts.google.com', 'https://accounts.google.com'].includes(String(claims.iss)) ||
    !Number.isFinite(claims.exp) || Number(claims.exp) <= nowSeconds ||
    !Number.isFinite(claims.iat) || Number(claims.iat) > nowSeconds + 60 ||
    nowSeconds - Number(claims.iat) > 10 * 60 ||
    typeof claims.sub !== 'string' || !claims.sub ||
    claims.nonce !== expectedNonce ||
    !emailVerified ||
    typeof claims.email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claims.email)
  ) return null;
  return {
    email: claims.email.trim().toLowerCase(),
    fullName: typeof claims.name === 'string' && claims.name.trim()
      ? claims.name.trim().slice(0, 60)
      : claims.email.split('@')[0],
  };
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

function clientIp(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 100) || 'unknown';
}

function cookiesReady(): boolean {
  return process.env.NODE_ENV !== 'production' || Boolean(process.env.COOKIE_SIGNING_SECRET?.trim());
}

async function beginGoogleSignIn(request: NextRequest): Promise<NextResponse> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const urls = configuredUrls(request);
  if (!clientId || !process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() || !urls || !cookiesReady()) {
    return redirectTo(request, '/signin', 'google-unavailable');
  }
  const state = randomBytes(32).toString('hex');
  const nonce = randomBytes(32).toString('hex');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const returnTo = safeAccountReturnPath(request.nextUrl.searchParams.get('next'));
  const statePayload = Buffer.from(JSON.stringify({ state, nonce, verifier, returnTo })).toString('base64url');
  const authorization = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorization.searchParams.set('client_id', clientId);
  authorization.searchParams.set('redirect_uri', urls.redirectUri);
  authorization.searchParams.set('response_type', 'code');
  authorization.searchParams.set('scope', 'openid email profile');
  authorization.searchParams.set('state', state);
  authorization.searchParams.set('nonce', nonce);
  authorization.searchParams.set('code_challenge', challenge);
  authorization.searchParams.set('code_challenge_method', 'S256');
  const response = NextResponse.redirect(authorization);
  setStateCookie(response, signSessionCookie(statePayload));
  return response;
}

async function finishGoogleSignIn(request: NextRequest): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get('code') || '';
  const state = request.nextUrl.searchParams.get('state') || '';
  const signedState = verifyAndExtractSessionCookie(request.cookies.get(STATE_COOKIE)?.value);
  const response = redirectTo(request, '/signin', 'google-failed');
  clearStateCookie(response);
  if (!code || !state || !signedState) return response;
  const statePayload = parseJsonSegment(signedState);
  if (
    !statePayload ||
    typeof statePayload.state !== 'string' ||
    typeof statePayload.nonce !== 'string' ||
    typeof statePayload.verifier !== 'string'
  ) return response;
  const stateMatches = Buffer.from(statePayload.state).length === Buffer.from(state).length &&
    timingSafeEqual(Buffer.from(statePayload.state), Buffer.from(state));
  if (!stateMatches) return response;

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const urls = configuredUrls(request);
  if (!clientId || !clientSecret || !urls || !cookiesReady()) return response;

  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: urls.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: statePayload.verifier,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenResponse.ok) return response;
    const tokenData = await tokenResponse.json() as { id_token?: string };
    if (!tokenData.id_token) return response;
    const identity = await verifyGoogleIdToken(tokenData.id_token, statePayload.nonce, clientId);
    if (!identity) return response;

    const gateway = await callAppsScript<{ userId: string; email: string; fullName: string }>(
      'account.googleLogin',
      { ...identity, userId: randomUUID() },
      { clientIp: clientIp(request) },
    );
    if (!gateway.ok || !gateway.data) return response;
    const sessionToken = randomBytes(32).toString('hex');
    const session = await callAppsScript<{
      userId: string;
      email: string;
      fullName: string;
      provider: 'Google';
    }>(
      'account.createSession',
      {
        userId: gateway.data.userId,
        sessionHash: createHash('sha256').update(sessionToken).digest('hex'),
        provider: 'Google',
        device: deviceName(request.headers.get('user-agent') || ''),
        location: 'Unknown location',
      },
      { clientIp: clientIp(request) },
    );
    if (!session.ok || !session.data) return response;
    const returnTo = safeAccountReturnPath(
      typeof statePayload.returnTo === 'string' ? statePayload.returnTo : null,
    );
    const success = NextResponse.redirect(new URL(returnTo, urls.appBaseUrl));
    clearStateCookie(success);
    success.cookies.set(ACCOUNT_COOKIE_NAME, signSessionCookie(sessionToken), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: ACCOUNT_SESSION_SECONDS,
    });
    return success;
  } catch (error) {
    console.error('[account-google] OAuth callback failed', {
      reason: error instanceof Error ? error.message : 'Unknown OAuth error.',
    });
    return response;
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (request.nextUrl.searchParams.has('code') || request.nextUrl.searchParams.has('error')) {
    return finishGoogleSignIn(request);
  }
  return beginGoogleSignIn(request);
}
