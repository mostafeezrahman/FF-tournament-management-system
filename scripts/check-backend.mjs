#!/usr/bin/env node
/**
 * Verifies the configured Google Apps Script Web App without printing any secrets.
 *
 * Usage:
 *   npm run check:backend
 *
 * Reads .env.local (or the process environment, which takes precedence), sends an
 * authenticated public.getConfig request, follows the Apps Script redirect chain,
 * and reports the real failure (404 deployment, secret mismatch, etc.).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadEnvFile(file) {
  const values = {};
  if (!fs.existsSync(file)) return values;

  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }

  return values;
}

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

function maskEndpoint(url) {
  return `${url.origin}${url.pathname.replace(/\/macros\/s\/[^/]+/, '/macros/s/<deployment>')}`;
}

const fileEnv = loadEnvFile(path.join(root, '.env.local'));
const rawUrl = (process.env.APPS_SCRIPT_URL || fileEnv.APPS_SCRIPT_URL || '').trim();
const internalSecret = (
  process.env.APPS_SCRIPT_INTERNAL_SECRET ||
  fileEnv.APPS_SCRIPT_INTERNAL_SECRET ||
  ''
).trim();

if (!rawUrl) fail('APPS_SCRIPT_URL is not set in .env.local or the process environment.');
if (!internalSecret) {
  fail('APPS_SCRIPT_INTERNAL_SECRET is not set in .env.local or the process environment.');
}

let url;
try {
  url = new URL(rawUrl);
} catch {
  fail('APPS_SCRIPT_URL is not a valid URL.');
}

if (
  url.protocol !== 'https:' &&
  !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '::1'].includes(url.hostname))
) {
  fail('APPS_SCRIPT_URL must use HTTPS.');
}

url.hash = '';
url.search = '';

let pathname = url.pathname.replace(/\/+$/, '');

if (url.hostname === 'script.google.com') {
  const match = pathname.match(/^\/macros\/s\/([^/]+)(?:\/(exec|dev))?$/);
  if (!match) {
    fail(
      'APPS_SCRIPT_URL must look like https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec.'
    );
  }

  const [, deploymentId, suffix] = match;
  if (suffix === 'dev') {
    fail('APPS_SCRIPT_URL uses the Apps Script /dev URL. Use the deployed /exec URL instead.');
  }
  if (!suffix) {
    console.warn('WARN: APPS_SCRIPT_URL is missing /exec; checking the normalized URL.');
    pathname = `/macros/s/${deploymentId}/exec`;
  }
  if (/^1[A-Za-z0-9_-]{20,}$/.test(deploymentId)) {
    console.warn(
      'WARN: this looks like the Apps Script project (Script) ID, not a deployment ID. A 404 is expected.'
    );
  }
}

url.pathname = pathname;
console.log(`Endpoint: ${maskEndpoint(url)}`);

async function sendAction(action) {
  let currentUrl = url;
  let method = 'POST';
  let response;
  const requestBody = JSON.stringify({
    action,
    internalSecret,
    sessionToken: '',
    clientIp: 'check-backend',
    payload: {},
  });

  for (let redirects = 0; redirects <= 3; redirects++) {
    response = await fetch(currentUrl, {
      method,
      headers:
        method === 'POST'
          ? { 'Content-Type': 'application/json', Accept: 'application/json' }
          : { Accept: 'application/json' },
      body: method === 'POST' ? requestBody : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(30_000),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) break;

      const nextUrl = new URL(location, currentUrl);
      console.log(`HTTP ${response.status} -> ${maskEndpoint(nextUrl)}`);

      if (nextUrl.hostname === 'accounts.google.com') {
        fail('Apps Script redirected to Google sign-in. Set Web App access to "Anyone".');
      }

      if (response.status === 303 || response.status === 301 || response.status === 302) {
        method = 'GET';
      }
      currentUrl = nextUrl;
      continue;
    }

    break;
  }
  return response;
}

const response = await sendAction('public.getConfig');

if (!response) fail('No response received from the Apps Script deployment.');

const text = await response.text();
console.log(`HTTP ${response.status} ${response.statusText}`);

let payload;
try {
  payload = text ? JSON.parse(text) : null;
} catch {
  console.error('Response was not JSON:');
  console.error(text.replace(/\s+/g, ' ').slice(0, 300));
  process.exit(1);
}

if (!payload || typeof payload.ok !== 'boolean') {
  console.error('Unexpected response envelope:', payload);
  process.exit(1);
}

if (!payload.ok) {
  const upstreamError = payload.error || 'unknown error';
  console.error(`FAIL: ${upstreamError}`);

  if (/unauthorized gateway request/i.test(upstreamError)) {
    console.error(
      'Hint: APPS_SCRIPT_INTERNAL_SECRET must exactly match INTERNAL_API_SECRET in Apps Script > Project Settings > Script Properties.'
    );
  } else if (response.status === 404) {
    console.error('Hint: use the current /exec deployment URL, not the Script ID or /dev URL.');
  }

  process.exit(1);
}

console.log('OK: backend is reachable, authenticated, and returned public.getConfig.');
console.log(
  `Tournament: ${payload.data?.tournamentName || '(unnamed)'}; registration: ${payload.data?.registrationStatus || 'unknown'}`
);

const accountResponse = await sendAction('account.getSession');
let accountPayload;
try {
  accountPayload = await accountResponse.json();
} catch {
  fail('Player account API returned a non-JSON response.');
}
if (!accountPayload || accountPayload.ok !== true || accountPayload.data?.session !== null) {
  console.error('FAIL: player account API is missing or returned an unexpected response.');
  if (/unknown action/i.test(String(accountPayload?.error || ''))) {
    console.error('Hint: deploy the current apps-script/Code.gs to the existing Web App deployment.');
  } else if (accountPayload?.error) {
    console.error(`Backend response: ${String(accountPayload.error).slice(0, 240)}`);
  }
  process.exit(1);
}
console.log('OK: player account API is deployed and unauthenticated session lookup returns null.');
