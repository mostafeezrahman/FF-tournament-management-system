# Free Fire Community Tournament Platform

Next.js 16 (App Router + TypeScript + Tailwind CSS) frontend paired with a Google Apps Script + Google Sheets backend.

## Quick Start Locally

1. Extract the zip archive.
2. Copy `.env.example` to `.env.local` and fill in `APPS_SCRIPT_URL`, `APPS_SCRIPT_INTERNAL_SECRET`, and `COOKIE_SIGNING_SECRET`.
3. Install dependencies and run the dev server:

```bash
npm install
npm run dev
```

4. Verify the backend connection (never prints secrets):

```bash
npm run check:backend
```

After changing `.env.local`, stop and restart `npm run dev` — Next.js only reads environment files at startup.

## Google Sheets & Apps Script Setup

1. Create a private Google Sheet and open **Extensions > Apps Script**.
2. Paste `apps-script/Code.gs`, save, and run `setupTournamentSheets()`.
3. Add `INTERNAL_API_SECRET` under **Project Settings > Script Properties**. Generate a long random value (for example `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) and use the **same value** for `APPS_SCRIPT_INTERNAL_SECRET` in `.env.local`.
4. Create your first manager account via `createManagerAccount(email, password, 'OWNER')`, then remove plain credentials from the editor.
5. Deploy as a **Web app** (**Execute as: Me**, **Who has access: Anyone**).
6. Open **Deploy > Manage deployments**, copy the **Web app** URL (it ends in `/exec`), and set it as `APPS_SCRIPT_URL`.

> When you change `Code.gs`, edit the existing deployment and deploy a **new version** to the same deployment. Creating a different deployment gives you a different URL.

## Environment Variables

| Variable | Used by | Notes |
| --- | --- | --- |
| `APPS_SCRIPT_URL` | Next.js server only | Full Web App deployment URL ending in `/exec`. The app normalizes a missing `/exec` suffix and rejects `/dev` URLs, but the URL must belong to a live deployment. |
| `APPS_SCRIPT_INTERNAL_SECRET` | Next.js server only | Sent in the POST body to Apps Script. Must exactly match `INTERNAL_API_SECRET` in Script Properties. Never reuse the public deployment ID. |
| `COOKIE_SIGNING_SECRET` | Next.js server only | Signs the manager session cookie. It is never sent to Google Apps Script. |

The app only calls Apps Script from server-side route handlers/page rendering. The secret is never exposed to the browser.

## Production Checklist

Run these before deploying:

```bash
npm ci
npm run lint
npm run typecheck
npm run build
npm audit --omit=dev
npm run check:backend
```

Expected:

- `npm run lint` passes with no errors (existing client-side `setState` and `<img>` notices are warnings for the later UI pass).
- `npm run typecheck` passes.
- `npm run build` completes.
- `npm audit --omit=dev` reports **0 vulnerabilities**.
- `npm run check:backend` reports **OK** and the tournament name.

Production requirements:

- Node.js **20.9 or newer** (declared in `package.json`).
- All three environment variables set in the hosting provider, not committed to Git.
- Apps Script deployed with **Execute as: Me** and **Who has access: Anyone**.
- `APPS_SCRIPT_URL` is the current `/exec` deployment URL.

## Deploying to Vercel

1. Push the repository to GitHub. `.env.local` is ignored by Git; only `.env.example` is committed.
2. Import the repository in Vercel.
3. Keep the detected framework as **Next.js**; build command `npm run build`.
4. Add `APPS_SCRIPT_URL`, `APPS_SCRIPT_INTERNAL_SECRET`, and `COOKIE_SIGNING_SECRET` in **Settings > Environment Variables** for Production and Preview.
5. Deploy, then open the site and run the public config/registration flow.
6. If you change an environment variable or `Code.gs`, redeploy the corresponding side.

## GitHub / Secrets

The committed `.gitignore` excludes:

- `node_modules/`, `.next/`, `out/`, `build/`, `dist/`, `.vercel/`
- `.env`, `.env.*` (except `.env.example`)
- `*.tsbuildinfo`, logs, editor/OS files
- `.clasp.json`, `.clasprc.json` and private keys

Before your first push:

```bash
git status
```

`.env.local` must **not** appear in the list. Source code, `apps-script/Code.gs`, `scripts/`, `public/`, `.env.example`, `package.json`, and `package-lock.json` should appear.

## Troubleshooting

### `Tournament Feed Temporarily Unavailable — Upstream backend returned HTTP 404`

The URL did not resolve to a live Web App deployment. Check all of the following:

- `APPS_SCRIPT_URL` ends in `/exec` (not `/dev`, and not a trailing slash).
- It contains the **deployment ID** from **Deploy > Manage deployments** (usually starts with `AKfycb...`), not the Apps Script **Script ID** from Project Settings (`https://script.google.com/macros/s/<SCRIPT_ID>/exec` returns 404).
- The deployment still exists and has not been archived/deleted.
- The Web App is deployed with **Execute as: Me** and **Who has access: Anyone**.

Run `npm run check:backend` to see the final HTTP status and a non-sensitive error reason.

### `Backend authentication failed: APPS_SCRIPT_INTERNAL_SECRET does not match...`

The shared secret is out of sync. Set the Apps Script Script Property `INTERNAL_API_SECRET` to exactly the same value as `APPS_SCRIPT_INTERNAL_SECRET` in `.env.local` (no quotes or extra whitespace), then restart the dev server. The value must not be the public deployment ID.

### `The Apps Script Web App returned a Google sign-in/error page`

The deployment is not public. Set **Who has access** to **Anyone**, redeploy, and use the `/exec` URL.
