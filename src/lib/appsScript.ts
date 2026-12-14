import crypto from 'crypto';
import { cookies } from 'next/headers';

const MANAGER_COOKIE_NAME = 'ff_mgr_session';
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_REDIRECTS = 3;
const APPS_SCRIPT_PATH_PATTERN = /^\/macros\/s\/([^/]+)(?:\/(exec|dev))?$/;

export interface AppsScriptResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  errors?: Array<{ field: string; code: string; message: string }>;
  upstreamStatus?: number;
}

interface AppsScriptConfig {
  url: URL;
  internalSecret: string;
}

class AppsScriptRequestError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(message: string, code: string, status?: number) {
    super(message);
    this.name = 'AppsScriptRequestError';
    this.code = code;
    this.status = status;
  }
}

function isLocalHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

/**
 * Normalizes the Apps Script Web App URL and catches the common causes of HTTP 404:
 * - the Script ID is used instead of the deployment ID;
 * - the /dev URL is used instead of /exec;
 * - the /exec suffix is missing.
 */
export function normalizeAppsScriptUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppsScriptRequestError(
      'APPS_SCRIPT_URL is not a valid URL. Use the full Apps Script Web App URL ending in /exec.',
      'INVALID_URL'
    );
  }

  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalHostname(parsed.hostname))) {
    throw new AppsScriptRequestError(
      'APPS_SCRIPT_URL must use HTTPS. Use the full Apps Script Web App URL ending in /exec.',
      'INVALID_URL'
    );
  }

  parsed.hash = '';
  parsed.search = '';

  let pathname = parsed.pathname.replace(/\/+$/, '');

  if (parsed.hostname === 'script.google.com') {
    const match = pathname.match(APPS_SCRIPT_PATH_PATTERN);
    if (!match) {
      throw new AppsScriptRequestError(
        'APPS_SCRIPT_URL is not a valid Apps Script Web App URL. It must look like https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec.',
        'INVALID_URL'
      );
    }

    const [, deploymentId, suffix] = match;

    if (suffix === 'dev') {
      throw new AppsScriptRequestError(
        'APPS_SCRIPT_URL points to the Apps Script /dev URL. The /dev URL only works for signed-in editors and is commonly returned as HTTP 404 to the server. Use the deployed /exec URL instead.',
        'INVALID_URL'
      );
    }

    if (!suffix) {
      console.warn('[apps-script] APPS_SCRIPT_URL is missing the /exec suffix. Using the normalized deployment URL.');
      pathname = `/macros/s/${deploymentId}/exec`;
    }

    if (/^1[A-Za-z0-9_-]{20,}$/.test(deploymentId)) {
      console.warn(
        '[apps-script] APPS_SCRIPT_URL appears to contain the Apps Script project (Script) ID, not a Web App deployment ID. This usually returns HTTP 404. Copy the URL from Deploy > Manage deployments (it starts with AKfycb...).'
      );
    }
  }

  parsed.pathname = pathname || '/';
  return parsed;
}

function readBackendConfig(): { config?: AppsScriptConfig; error?: string; code?: string } {
  const rawUrl = process.env.APPS_SCRIPT_URL?.trim();
  const internalSecret = process.env.APPS_SCRIPT_INTERNAL_SECRET?.trim();

  if (!rawUrl) {
    return {
      error: 'Backend is not configured yet. Organizer must set APPS_SCRIPT_URL.',
      code: 'NOT_CONFIGURED',
    };
  }

  if (!internalSecret) {
    return {
      error: 'Backend is not configured yet. Organizer must set APPS_SCRIPT_INTERNAL_SECRET.',
      code: 'NOT_CONFIGURED',
    };
  }

  try {
    return {
      config: {
        url: normalizeAppsScriptUrl(rawUrl),
        internalSecret,
      },
    };
  } catch (error) {
    if (error instanceof AppsScriptRequestError) {
      return { error: error.message, code: error.code };
    }
    return { error: 'APPS_SCRIPT_URL is invalid.', code: 'INVALID_URL' };
  }
}

export function isBackendConfigured(): boolean {
  return Boolean(
    process.env.APPS_SCRIPT_URL?.trim() && process.env.APPS_SCRIPT_INTERNAL_SECRET?.trim()
  );
}

function sanitizeForLog(value: string, maxLength = 300): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function safeEndpoint(url: URL): string {
  const pathname = url.pathname.replace(/\/macros\/s\/[^/]+/, '/macros/s/<deployment>');
  return `${url.origin}${pathname}`;
}

function logUpstreamFailure(
  action: string,
  status: number,
  finalUrl: URL,
  reason: string,
  details?: string
): void {
  console.error('[apps-script] request failed', {
    action,
    status,
    endpoint: safeEndpoint(finalUrl),
    reason,
    ...(details ? { upstream: sanitizeForLog(details) } : {}),
  });
}

function mapHttpStatus(status: number): { message: string; code: string } {
  if (status === 404) {
    return {
      message:
        'Tournament backend deployment not found (HTTP 404). APPS_SCRIPT_URL must be the current Web App /exec URL from Deploy > Manage deployments — not the Script ID, a /dev URL, or an archived deployment.',
      code: 'DEPLOYMENT_NOT_FOUND',
    };
  }

  if (status === 401 || status === 403) {
    return {
      message: `Tournament backend denied access (HTTP ${status}). Redeploy the Web App with "Execute as: Me" and "Who has access: Anyone".`,
      code: 'ACCESS_DENIED',
    };
  }

  if (status === 405) {
    return {
      message:
        'Tournament backend rejected the POST (HTTP 405). The deployed Apps Script version may be missing doPost — deploy a new version of apps-script/Code.gs.',
      code: 'METHOD_NOT_ALLOWED',
    };
  }

  if (status >= 300 && status < 400) {
    return {
      message: `Apps Script returned an unexpected redirect (HTTP ${status}) without a usable Location header. Use the direct /exec deployment URL.`,
      code: 'UNEXPECTED_REDIRECT',
    };
  }

  if (status >= 500) {
    return {
      message: `Tournament backend failed with HTTP ${status}. Check the Apps Script Executions log.`,
      code: 'UPSTREAM_ERROR',
    };
  }

  return {
    message: `Upstream backend returned HTTP ${status}.`,
    code: 'UPSTREAM_ERROR',
  };
}

function mapUpstreamError(upstreamError: string, action: string): { message: string; code: string } {
  if (/unauthorized gateway request/i.test(upstreamError)) {
    return {
      message:
        'Backend authentication failed: APPS_SCRIPT_INTERNAL_SECRET does not match the INTERNAL_API_SECRET Script Property in Apps Script. Set both to the same value, then restart the dev server if you changed .env.local.',
      code: 'SECRET_MISMATCH',
    };
  }

  if (/unknown action/i.test(upstreamError)) {
    return {
      message: `Backend action mismatch: the deployed Apps Script does not recognize "${action}". Redeploy the latest apps-script/Code.gs.`,
      code: 'UNKNOWN_ACTION',
    };
  }

  return {
    message: upstreamError || 'Tournament backend rejected the request.',
    code: 'UPSTREAM_ERROR',
  };
}

interface AppsScriptFetchResult {
  response: Response;
  finalUrl: URL;
}

async function fetchAppsScript(
  config: AppsScriptConfig,
  action: string,
  payload: Record<string, unknown>,
  options: { sessionToken?: string; clientIp?: string }
): Promise<AppsScriptFetchResult> {
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const headers = new Headers({
    'Content-Type': 'application/json',
    Accept: 'application/json',
  });

  let currentUrl = config.url;
  let method = 'POST';
  let body: BodyInit | undefined = JSON.stringify({
    action,
    internalSecret: config.internalSecret,
    sessionToken: options.sessionToken || '',
    clientIp: options.clientIp || 'unknown',
    payload,
  });

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
    const response = await fetch(currentUrl, {
      method,
      headers,
      body,
      cache: 'no-store',
      redirect: 'manual',
      signal: timeoutSignal,
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return { response, finalUrl: currentUrl };
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        throw new AppsScriptRequestError(
          'Apps Script returned an invalid redirect URL.',
          'INVALID_REDIRECT',
          response.status
        );
      }

      if (nextUrl.hostname === 'accounts.google.com') {
        throw new AppsScriptRequestError(
          'The Apps Script Web App is not publicly accessible. Set "Who has access" to "Anyone" and redeploy the Web App.',
          'ACCESS_DENIED',
          response.status
        );
      }

      if (
        response.status === 303 ||
        ((response.status === 301 || response.status === 302) && method !== 'GET' && method !== 'HEAD')
      ) {
        method = 'GET';
        body = undefined;
        headers.delete('Content-Type');
      }

      currentUrl = nextUrl;
      continue;
    }

    return { response, finalUrl: currentUrl };
  }

  throw new AppsScriptRequestError(
    'Apps Script redirected too many times. Check that APPS_SCRIPT_URL is the direct /exec deployment URL.',
    'TOO_MANY_REDIRECTS'
  );
}

async function parseAppsScriptResponse<T>(
  response: Response,
  finalUrl: URL,
  action: string
): Promise<AppsScriptResponse<T>> {
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();

  if (!response.ok) {
    const mapped = mapHttpStatus(response.status);
    logUpstreamFailure(action, response.status, finalUrl, mapped.message, text);
    return {
      ok: false,
      error: mapped.message,
      code: mapped.code,
      upstreamStatus: response.status,
    };
  }

  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    const looksLikeGooglePage = /accounts\.google\.com|sign in|unable to open the file|authorization required/i.test(
      text
    );
    const message = looksLikeGooglePage
      ? 'The Apps Script Web App returned a Google sign-in/error page instead of JSON. Set "Who has access" to "Anyone" and use the current /exec deployment.'
      : 'The Apps Script Web App returned a non-JSON response. Check that APPS_SCRIPT_URL points to the live /exec deployment.';

    logUpstreamFailure(action, response.status, finalUrl, message, `${contentType} ${text}`);
    return {
      ok: false,
      error: message,
      code: 'NON_JSON_RESPONSE',
      upstreamStatus: response.status,
    };
  }

  if (!parsed || typeof parsed !== 'object' || typeof (parsed as { ok?: unknown }).ok !== 'boolean') {
    const message =
      'The Apps Script Web App returned an unexpected response envelope. Redeploy the latest apps-script/Code.gs.';
    logUpstreamFailure(action, response.status, finalUrl, message, text);
    return {
      ok: false,
      error: message,
      code: 'INVALID_RESPONSE',
      upstreamStatus: response.status,
    };
  }

  const result = parsed as AppsScriptResponse<T>;
  if (!result.ok) {
    if (result.code === 'AUTH_REQUIRED') {
      return {
        ...result,
        error: result.error || 'An account is needed to continue.',
        code: 'AUTH_REQUIRED',
      };
    }
    const mapped = mapUpstreamError(typeof result.error === 'string' ? result.error : '', action);
    logUpstreamFailure(action, response.status, finalUrl, mapped.message, result.error);
    return {
      ...result,
      error: mapped.message,
      code: mapped.code,
      upstreamStatus: response.status,
    };
  }

  return result;
}

export async function callAppsScript<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
  options: { sessionToken?: string; clientIp?: string } = {}
): Promise<AppsScriptResponse<T>> {
  const { config, error, code } = readBackendConfig();

  if (!config) {
    console.error('[apps-script] configuration error', { action, code, reason: error });
    return {
      ok: false,
      error: error || 'Backend is not configured yet.',
      code,
    };
  }

  try {
    const { response, finalUrl } = await fetchAppsScript(config, action, payload, options);
    return await parseAppsScriptResponse<T>(response, finalUrl, action);
  } catch (error) {
    if (error instanceof AppsScriptRequestError) {
      logUpstreamFailure(action, error.status || 0, config.url, error.message);
      return {
        ok: false,
        error: error.message,
        code: error.code,
        upstreamStatus: error.status,
      };
    }

    const message = error instanceof Error ? error.message : String(error);
    const isTimeout =
      error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    const friendly = isTimeout
      ? `Tournament backend timed out after ${REQUEST_TIMEOUT_MS / 1000}s. Check the Apps Script Executions log and try again.`
      : 'Unable to reach the tournament backend service. Check APPS_SCRIPT_URL and that the deployment is live.';

    console.error('[apps-script] network failure', {
      action,
      endpoint: safeEndpoint(config.url),
      timeout: isTimeout,
      reason: message,
    });

    return {
      ok: false,
      error: friendly,
      code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
    };
  }
}

let warnedAboutCookieSecret = false;

function getCookieSigningSecret(): string | null {
  const secret = process.env.COOKIE_SIGNING_SECRET?.trim();
  if (secret) return secret;

  if (!warnedAboutCookieSecret) {
    warnedAboutCookieSecret = true;
    if (process.env.NODE_ENV === 'production') {
      console.error(
        '[auth] COOKIE_SIGNING_SECRET is not set. Manager login and session verification are disabled.'
      );
    } else {
      console.warn(
        '[auth] COOKIE_SIGNING_SECRET is not set. Using the development fallback; set a strong secret before deploying.'
      );
    }
  }

  return process.env.NODE_ENV === 'production' ? null : 'fallback-dev-only-change-me';
}

export function signSessionCookie(rawToken: string): string {
  const secret = getCookieSigningSecret();
  if (!secret) throw new Error('COOKIE_SIGNING_SECRET is not configured.');
  const sig = crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
  return `${rawToken}.${sig}`;
}

export function verifyAndExtractSessionCookie(cookieValue?: string): string | null {
  if (!cookieValue) return null;
  const parts = cookieValue.split('.');
  if (parts.length !== 2) return null;
  const [rawToken, sig] = parts;
  const secret = getCookieSigningSecret();
  if (!secret) return null;
  const expectedSig = crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
  try {
    if (crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expectedSig, 'hex'))) {
      return rawToken;
    }
  } catch {
    return null;
  }
  return null;
}

export async function getManagerTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(MANAGER_COOKIE_NAME)?.value;
  return verifyAndExtractSessionCookie(raw);
}

export { MANAGER_COOKIE_NAME };
