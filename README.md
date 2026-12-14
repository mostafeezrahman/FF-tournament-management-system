# Free Fire Community Tournament Platform

A complete tournament website for a Free Fire community event: public event page, player accounts, team registration, payment-claim review, team status lookup, time-locked room credentials, and a private organizer control room.

The website is built with **Next.js 16** (App Router, TypeScript, Tailwind CSS). The backend is a **Google Apps Script Web App** bound to a **private Google Spreadsheet**, which is the single source of truth for every tournament setting, team, payment, room credential, manager account, and audit log entry.

> **The short version:** players register on the website, pay the entry fee by bKash or Nagad, and submit the transaction ID. An organizer approves or rejects the payment in the control room. Approved teams can reveal the custom-room ID and password only after the organizer's release time. Everything is stored in Google Sheets, and the browser never receives the backend secret.

---

## Table of Contents

1. [Current Verified State](#current-verified-state)
2. [How to Read This Document](#how-to-read-this-document)
3. [What This Website Does](#what-this-website-does)
4. [The Mental Model in 60 Seconds](#the-mental-model-in-60-seconds)
5. [Quick Facts](#quick-facts)
6. [Feature Checklist](#feature-checklist)
7. [Technology Stack](#technology-stack)
8. [Architecture and Data Flow](#architecture-and-data-flow)
9. [Repository Map](#repository-map)
10. [Prerequisites](#prerequisites)
11. [Environment Variables](#environment-variables)
12. [Local Development Setup](#local-development-setup)
13. [Google Sheets and Apps Script Setup](#google-sheets-and-apps-script-setup)
14. [Google Sheets Data Model](#google-sheets-data-model)
15. [Tournament Configuration Reference](#tournament-configuration-reference)
16. [Page-by-Page Behavior](#page-by-page-behavior)
17. [End-to-End Workflows](#end-to-end-workflows)
18. [API Reference](#api-reference)
19. [Manager Dashboard Guide](#manager-dashboard-guide)
20. [Security Model](#security-model)
21. [Operations Runbook](#operations-runbook)
22. [Troubleshooting](#troubleshooting)
23. [Production Deployment](#production-deployment)
24. [Git and GitHub](#git-and-github)
25. [Verification and Testing](#verification-and-testing)
26. [Known Limitations and Future Work](#known-limitations-and-future-work)
27. [AI and Chatbot Quick Context](#ai-and-chatbot-quick-context)
28. [Glossary](#glossary)
29. [Appendix A: Exact Sheet Headers](#appendix-a-exact-sheet-headers)
30. [Appendix B: Exact Configuration Keys](#appendix-b-exact-configuration-keys)
31. [Appendix C: HTTP and Error Codes](#appendix-c-http-and-error-codes)
32. [Documentation Maintenance](#documentation-maintenance)
33. [Player account backend](#player-account-backend)

---

## Current Verified State

As of **12 December 2026**, the following has been verified in the source and production build:

| Check | Result |
| --- | --- |
| `npm run check:backend` | **OK** — authenticated `public.getConfig` succeeded |
| Public configuration API | **200** with live tournament data |
| Homepage | **200**, renders the live tournament name, no upstream error |
| `/register` | **200** |
| `/manager/login` | **200** |
| Manager API without a cookie | **401 Unauthorized** |
| Production build | **Passes** |
| TypeScript typecheck | **Passes** |
| ESLint | **0 errors**, a few warnings deferred to the UI pass |
| `npm audit` | **0 vulnerabilities** |
| Leaderboard manager | Font scope, day controls, match controls, and production build verified |
| Live tournament status | `registration_status = SETUP` |

> **Important:** the working Apps Script deployment is authenticated, but it may be running an **older copy** of `apps-script/Code.gs`. After any backend change, paste the latest `Code.gs` into the editor and deploy a **new version of the existing deployment** so the `/exec` URL stays the same. This README documents the source in this repository, which is the intended latest behavior.

> **Source update — 6 December 2026:** `npm run typecheck`, ESLint on the changed files, and `npm run build` pass for the current workspace. The live deployment has not been re-verified after these source changes; deploy the latest `apps-script/Code.gs` before relying on the updated registration states or Bengali event-content fields.

> **Player account backend update — 14 December 2026:** local typecheck, ESLint, and production build pass. The live gateway still serves tournament configuration, but the account probe reports an unknown/missing account action. Deploy the updated `apps-script/Code.gs` as a new version of the existing Web App before enabling player accounts. Google OAuth and reset email also require the deployment variables and Apps Script MailApp authorization in [Player Accounts](./docs/player-accounts.md).

---

## How to Read This Document

- **New to the project?** Read [What This Website Does](#what-this-website-does), [The Mental Model in 60 Seconds](#the-mental-model-in-60-seconds), and [Architecture and Data Flow](#architecture-and-data-flow).
- **Setting it up for the first time?** Follow [Prerequisites](#prerequisites) through [Google Sheets and Apps Script Setup](#google-sheets-and-apps-script-setup).
- **Running the event?** Use [Operations Runbook](#operations-runbook) and [Manager Dashboard Guide](#manager-dashboard-guide).
- **Something is broken?** Jump to [Troubleshooting](#troubleshooting). The “Unauthorized gateway request” section is the most common issue.
- **You are an AI assistant or chatbot?** Read [AI and Chatbot Quick Context](#ai-and-chatbot-quick-context) first; it is a compressed, factual briefing with the rules that must not be violated.
- **You need exact field names?** See [Appendix A](#appendix-a-exact-sheet-headers) and [Appendix B](#appendix-b-exact-configuration-keys).

Words in `code font` are exact identifiers: environment variable names, sheet names, column headers, API actions, or configuration keys. Use them exactly as written.

---

## What This Website Does

### For players (public, no account required)

1. **See the event** — tournament name, organizer, description, announcement banner, prize pool, match date, countdown, enabled modes, entry fees, slots used and remaining, rules, payment numbers, and support contact.
   - The public pages have an English/Bengali language switch in the navigation; the selected language is saved in the `bbc-language` cookie.
2. **Register a team** — choose SOLO (1 player), DUO (2 players), or SQUAD (4 players plus an optional substitute), enter the captain's details and each player's in-game name and Free Fire UID, then submit a bKash or Nagad payment claim with the sender number and transaction ID.
3. **Receive a private Team Code** — after a successful registration the website shows a Team Code such as `FF-ABCD-EFGH`, with copy and downloadable receipt options. The code is used for status and room lookup, and organizers can retrieve it from the private control room if needed.
4. **Check status** — enter the Team Code plus the registered captain phone number to see the roster and payment status (`PENDING`, `APPROVED`, or `REJECTED`, with the rejection reason if any).
5. **Reveal room credentials** — once the payment is approved **and** the organizer's release time has passed, the same lookup page can reveal the room ID and password.

### For organizers (private control room)

1. **Review teams and payments** — search and filter every registration, inspect the roster and payment claim, then approve or reject with an optional rejection reason.
2. **Update event settings live** — tournament name, fees, slot limits, enabled modes, payment numbers, rules, announcement, banner/logo URLs, and registration status. Changes are written to the sheet and appear on the public site on the next request.
3. **Schedule room credentials** — store the room ID, password, and ISO release timestamp. The public API will not reveal them before that timestamp and will never reveal them to an unapproved team.
4. **Export CSV** — download the filtered team/payment list for offline use.
5. **Review audit logs** — see the last 40 manager actions (login, payment decisions, configuration changes, room updates, exports).

### What the website deliberately does not do

- It does not process money. bKash/Nagad transfers happen outside the website; the site only records the claim and the organizer's decision.
- Player accounts use server-side email/password authentication and optional Google OAuth, with account data stored in separate private Google Sheets tabs. Registrations submitted while signed in are associated with that account; the existing Team Code plus phone registration/status flow remains available. See [Player Accounts](./docs/player-accounts.md).
- It does not store full card, bank, or mobile-wallet credentials.
- It does not expose the Apps Script shared secret or the Google Sheet to the browser.
- It does not send automated email or SMS notifications.

---

### A simple story: from registration to room access

1. **Rumi sees the event.** The homepage loads the tournament name, prize pool, date, rules, entry fees, and payment numbers from the organizer's Google Sheet.
2. **Rumi registers a SQUAD.** Rumi enters the team name, captain phone, and four players' in-game names and UIDs. The website checks the format before submitting.
3. **Rumi pays by bKash.** Rumi sends 400 BDT to the official number, then enters the bKash sender number and transaction ID on step 3.
4. **Rumi receives a Team Code.** The website stores the registration, payment claim, and code, then shows a code like `FF-ABCD-EFGH`. Rumi saves it; organizers can also find it in the private control room.
5. **The organizer checks the statement.** In the control room, the organizer sees the team and the claim. After matching the amount, sender, and TrxID, the organizer clicks Approve.
6. **Rumi checks status.** Rumi enters the Team Code and captain phone on `/register`. The page now says `PAYMENT: APPROVED`.
7. **The release time passes.** The organizer has already saved the room ID, password, and a release time of 7:45 PM. At 7:45 PM, the “Retrieve Room ID & Password” button starts working for approved teams.
8. **Rumi joins the match.** Rumi copies the room ID and password into Free Fire. The organizer never had to send credentials individually, and unapproved teams never see them.

If anything goes wrong, the organizer can read the audit log, and the player can read the error message on the status page.

### Common questions

| Question | Answer |
| --- | --- |
| Does the website take my money? | No. You send money through bKash/Nagad yourself; the site records the claim for the organizer to verify. |
| Is this a betting or gambling site? | No. It is a community tournament registration and room-credential portal. |
| Where is my Team Code? | It is shown after registration and is available to organizers in the private control room. Keep it private because it is used for status and room lookup. |
| Why is my payment still pending? | The organizer has not reviewed it yet, or the amount/sender/TrxID did not match the statement. |
| Why can't I see the room ID? | The payment must be approved **and** the organizer's release time must have passed. |
| Can I change my roster? | There is no self-service editor. Contact the organizer; they can update the sheet directly if the rules allow it. |
| Do I need an account? | No. Players use a Team Code plus their registered phone number. Only organizers have accounts. |
| Is my phone number public? | No. It is visible to organizers and returned only when someone supplies both the correct Team Code and phone number. |
| What if registration is closed? | The form shows the current status. You can still look up an existing team and its room credentials. |

## The Mental Model in 60 Seconds

```text
Player's browser
   │  HTTPS, same-origin requests only
   ▼
Next.js server (pages + /api route handlers)
   │  POST JSON: action + payload + shared secret (+ manager/player session)
   ▼
Google Apps Script Web App (doPost)
   │  validates secret, action, session, and payload
   ▼
Bound Google Spreadsheet (the database)
   ├── TOURNAMENT_CONFIG     → event settings
   ├── TEAM_REGISTRATIONS    → teams, rosters, status
   ├── PAYMENT_RECORDS       → bKash/Nagad claims and decisions
   ├── ROOM_CREDENTIALS      → one room ID/password + release time
   ├── MANAGER_ACCOUNTS      → organizer logins (hashed passwords)
   ├── MANAGER_LOGS          → audit trail
   ├── ACCOUNT_USERS         → player credentials and profiles
   ├── ACCOUNT_TEAMS         → player-owned teams
   ├── ACCOUNT_SESSIONS      → hashed player sessions and revocation
   ├── ACCOUNT_HISTORY       → player account events
   └── ACCOUNT_RESETS        → one-use password reset tokens
```

Three rules explain almost everything:

1. **Google Sheets is the database.** The website holds no durable state. If a change is not in the sheet, it did not happen.
2. **The browser never calls Apps Script.** All Apps Script calls happen inside Next.js server code. Google sign-in uses a standard OAuth redirect, and the server verifies the returned identity before creating a session. The Apps Script shared secret stays on the server.
3. **Two secrets are different.** `APPS_SCRIPT_INTERNAL_SECRET` authenticates Next.js to Apps Script. `COOKIE_SIGNING_SECRET` signs the manager cookie. They are not interchangeable, and neither is the public deployment ID.

---

## Quick Facts

| Item | Value |
| --- | --- |
| Project name | `ff-community-tournament-platform` |
| Frontend | Next.js `16.4.6`, React `19.3.1`, TypeScript, Tailwind CSS |
| Backend | Google Apps Script (`apps-script/Code.gs`) |
| Database | Bound Google Spreadsheet |
| Public pages | `/`, `/register` |
| Organizer pages | `/manager/login`, `/manager` |
| Node.js requirement | `>=20.9.0` |
| Default tournament | Baliadangi BOOYAH Cup R1 |
| Default organizer | Bengal Esports Community |
| Default modes | SOLO, DUO, SQUAD |
| Default fees | 100 / 200 / 400 BDT |
| Default slots | 48 / 24 / 12 |
| Default start | `2026-12-20T20:00:00+06:00` |
| Timezone for display | Asia/Dhaka (UTC+6) |
| Manager session lifetime | 4 hours (Apps Script cache entry 4 hours) |
| Manager cookie lifetime | 4 hours, `HttpOnly`, `SameSite=Strict` |
| Backend request timeout | 30 seconds |
| Max redirects followed | 3 |
| Registration rate limit | 10 attempts per IP per 10 minutes |
| Status lookup rate limit | 12 per IP per 5 minutes |
| Room lookup rate limit | 15 per IP per 5 minutes |
| Manager login rate limit | 8 per IP per 10 minutes |
| Audit log shown in dashboard | Last 40 entries |

---

## Feature Checklist

### Public experience

- [x] Live event configuration from Google Sheets
- [x] Status badge for `OPEN`, `CLOSED`, and `SETUP`
- [x] Prize pool, schedule, countdown, and remaining-slot summary
- [x] Three tournament modes with per-mode fees and slot caps
- [x] Four-step registration wizard with client and server validation
- [x] Optional SQUAD substitute
- [x] bKash and Nagad payment claims
- [x] One-time Team Code receipt with copy-to-clipboard
- [x] Downloadable text receipt with the Team Code and status lookup instructions
- [x] Approved-team PDF with private Team Code, roster, payment, and released room details
- [x] Team status lookup using Team Code + captain phone
- [x] Payment rejection reason shown to the player
- [x] Time-locked room credentials for approved teams
- [x] Responsive mobile-first layout
- [x] Configurable hero banner and event logo
- [x] English/Bengali language switch across player-facing pages and the approved-team PDF
- [x] Optional Bengali announcement, tournament rules, and payment instructions
- [x] Closed/setup registration states stop new registrations; the hero countdown displays zero while registration is not open
- [x] Team status lookup remains available when event configuration cannot be loaded
- [x] News & Updates page with category filters, a featured post, ticker, and scheduled/expiring posts
- [x] Authenticated manager posting, editing, pinning, hiding, and deletion without a page reload

### Organizer experience

- [x] Password login with hashed credentials
- [x] HttpOnly, signed session cookie
- [x] Dashboard totals: pending, approved, and slots per mode
- [x] Team search by name, registration ID, phone, or transaction ID
- [x] Mode and payment-status filters
- [x] Approve/reject payment claims
- [x] CSV export of filtered teams
- [x] Live configuration editor
- [x] Room ID, password, and release-time editor
- [x] Audit log viewer
- [x] Manual refresh from the sheet
- [x] Logout that clears both the cookie and the server session

### Backend and security

- [x] Shared-secret gateway authentication with constant-time comparison
- [x] Script Properties for the backend secret (never in source)
- [x] Server-only secret usage
- [x] Team Code hash verification with raw code available only in the private organizer sheet/control room
- [x] Password hashing with per-user salt and 1,500 SHA-256 iterations
- [x] Rate limiting through Apps Script cache
- [x] Script lock around registration and payment decisions
- [x] Input sanitization and length limits
- [x] Formula-injection protection in user text (`=`, `+`, `-`, `@` stripped at the start)
- [x] Duplicate UID, phone, and transaction checks
- [x] Slot-cap enforcement
- [x] Server-side amount verification against the configured fee
- [x] Safe, generic server errors (details go to the Apps Script log)
- [x] Security headers and production CSP
- [x] Timing-safe cookie signature verification
- [x] Production fail-closed if `COOKIE_SIGNING_SECRET` is missing
- [x] Actionable upstream error mapping in the Next.js layer

---

## Technology Stack

| Layer | Technology | Why it is used |
| --- | --- | --- |
| UI framework | Next.js 16 App Router | Server rendering, route handlers, simple deployment |
| Language | TypeScript 5 | Type safety across pages, API routes, and shared types |
| Styling | Tailwind CSS 3 | Utility-first responsive design and custom arena theme |
| Icons | lucide-react | Consistent icon set |
| Fonts | Local Moonscape, Space Grotesk, Space Mono, and Cascadia Code; Bengali-capable system font fallback for translated copy | Preserve the esports display artwork while rendering Bengali UI text |
| Backend | Google Apps Script | Serverless JSON API with no separate hosting bill |
| Database | Google Sheets | Free, familiar, editable by organizers, auditable |
| Auth | Apps Script cache sessions + HMAC-signed cookie | No external auth provider required |
| Validation | Shared TypeScript validators + Apps Script validators | Reject bad data on both sides |
| Deployment | Vercel (recommended) or any Node host | Native Next.js support |
| Diagnostics | `scripts/check-backend.mjs` | Verifies the live gateway without printing secrets |

## Architecture and Data Flow

### Request path for a public action

Example: a player submits the registration form.

```text
1. Browser (RegistrationForm.tsx)
   POST /api/public/register  { mode, teamName, players, payment... }

2. Next.js route handler (src/app/api/public/register/route.ts)
   - validates the JSON body with validateRegistrationPayload()
   - reads the caller IP from x-forwarded-for
   - calls callAppsScript('public.register', payload, { clientIp })

3. Shared server helper (src/lib/appsScript.ts)
   POST https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec
   {
     "action": "public.register",
     "internalSecret": "...",
     "sessionToken": "",
     "clientIp": "203.0.113.10",
     "payload": { ... }
   }
   - follows the Apps Script 302 redirect (POST becomes GET, as Google requires)
   - enforces a 30-second timeout
   - maps HTTP and upstream errors to safe messages

4. Apps Script doPost(e)
   - parses JSON
   - compares body.internalSecret with Script Property INTERNAL_API_SECRET
   - routes the action to handlePublicRegister_()
   - checks rate limit, lock, registration status, mode, roster, payment,
     amount, slot cap, duplicate phone, duplicate TrxID
   - appends one row to TEAM_REGISTRATIONS and one row to PAYMENT_RECORDS
   - returns { ok: true, data: { registrationId, paymentId, teamCode, ... } }

5. Browser
   - shows the one-time Team Code and registration receipt
```

### Request path for a manager action

Example: approving a payment.

```text
1. Manager signs in at /manager/login.
2. Next.js calls manager.login with email + password.
3. Apps Script verifies the salted hash and creates a random session token
   stored in CacheService for 4 hours.
4. Next.js signs the token with COOKIE_SIGNING_SECRET (HMAC-SHA256) and sets
   the ff_mgr_session cookie: HttpOnly, SameSite=Strict, Secure in production.
5. On every manager request, Next.js verifies the cookie signature, extracts
   the raw token, and sends it as sessionToken in the Apps Script body.
6. Apps Script loads SESSION_<token> from CacheService, checks expiry, and
   only then reads or mutates the sheet.
7. The cookie is never readable by client JavaScript and is not stored in the sheet.
```

### Trust boundaries

| Boundary | Trusted? | Controls |
| --- | --- | --- |
| Browser → Next.js | No | Server-side validation, size/shape checks, cookie signature |
| Next.js → Apps Script | Yes, if secret matches | `INTERNAL_API_SECRET` shared secret, HTTPS |
| Apps Script → Google Sheet | Yes | Script runs as the sheet owner |
| Browser → Google Sheet | Never allowed | Sheet stays private; no public sharing required |
| Browser → Apps Script directly | Not used | Deployment is public for server access but rejects requests without the secret |

> Apps Script Web Apps deployed with “Who has access: Anyone” are reachable by URL. The shared secret is what prevents unauthorized callers from using the API. Never put the secret in client code, URLs, screenshots, or Git.

### What happens in real time

The public leaderboard uses Ably WebSocket push when `ABLY_API_KEY` is configured, with an 8-second polling fallback. Without Ably it continues to update automatically by polling:

- The homepage and `/register` are `force-dynamic`, so every page request calls `public.getConfig` and shows the latest sheet values.
- Apps Script reads bypass the Next.js fetch cache. The normal public leaderboard route uses a brief shared-cache window; event-driven snapshots bypass it.
- Successful Control Room leaderboard changes publish a sanitized, published-only snapshot to connected leaderboard pages. Draft matches remain hidden.
- Direct Google Sheets changes do not emit push events; the polling fallback picks them up automatically.
- The manager dashboard loads once on mount, then updates when the organizer clicks refresh or performs an action.
- A new registration becomes visible to managers on their next refresh.
- An approval or rejection becomes visible to the player on their next status lookup.
- Room credentials become available exactly when the Apps Script server clock passes `release_time`; there is no push notification.
- Changes made directly in Google Sheets are picked up on the next request.
- Apps Script `CacheService` stores sessions and rate-limit counters, not tournament data.
- The countdown ticks in the browser; it does not call the server every second.

### Read versus write paths

| Operation | Reads | Writes |
| --- | --- | --- |
| Public config | `TOURNAMENT_CONFIG`, `TEAM_REGISTRATIONS` (counts) | — |
| Registration | config, registrations, payments | registrations, payments |
| Status lookup | registrations, payments, config, room | — |
| Room reveal | registrations, payments, room | — |
| Manager login | managers | logs, cache session |
| Overview | all sheets except managers | — |
| Payment decision | payments, registrations | payments, registrations, logs |
| Config update | config | config, logs |
| Room update | room | room, logs |
| CSV export | all via overview | logs |

---

## Repository Map

```text
FF tournament managment system/
├── apps-script/
│   └── Code.gs                 # Entire Google Apps Script backend
├── public/
│   └── images/                 # Optional local banner/logo assets
├── scripts/
│   └── check-backend.mjs       # Live backend diagnostic; never prints secrets
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Root layout, fonts, metadata
│   │   ├── globals.css         # Tailwind layers and arena theme utilities
│   │   ├── page.tsx            # Public homepage (server-rendered)
│   │   ├── register/page.tsx   # Registration + status lookup page
│   │   ├── manager/
│   │   │   ├── login/page.tsx  # Organizer login
│   │   │   └── page.tsx        # Organizer control room (client component)
│   │   └── api/
│   │       ├── public/
│   │       │   ├── config/route.ts    # GET  public.getConfig
│   │       │   ├── register/route.ts  # POST public.register
│   │       │   ├── status/route.ts    # POST public.lookupStatus
│   │       │   └── room/route.ts      # POST public.getRoom
│   │       └── manager/
│   │           ├── login/route.ts     # POST manager.login + cookie
│   │           ├── logout/route.ts    # POST manager.logout + cookie clear
│   │           ├── overview/route.ts  # GET  manager.getOverview
│   │           ├── decision/route.ts  # POST manager.decidePayment
│   │           ├── config/route.ts    # POST manager.updateConfig
│   │           ├── room/route.ts      # POST manager.updateRoom
│   │           └── export/route.ts    # GET  manager.exportCsv (CSV download)
│   ├── components/
│   │   ├── Navbar.tsx          # Sticky navigation with optional logo
│   │   ├── HeroBanner.tsx      # Event hero, status badge, remaining slots
│   │   ├── CountdownTimer.tsx  # Live countdown to tournament start
│   │   ├── RegistrationForm.tsx# Four-step player registration wizard
│   │   └── StatusLookup.tsx    # Team status and room-credential reveal
│   └── lib/
│       ├── appsScript.ts       # Gateway client, URL normalization, error mapping,
│       │                       # cookie signing/verification
│       ├── api.ts              # Guarded JSON body reader
│       ├── types.ts            # Shared public types
│       └── validation.ts       # Phone, UID, TrxID, image URL, registration rules
├── .env.example                # Placeholder environment template (committed)
├── .env.local                  # Real local secrets (ignored by Git)
├── .gitignore                  # Secret and build-output exclusions
├── eslint.config.mjs           # ESLint 9 flat configuration
├── next.config.mjs             # Security headers, CSP, image patterns
├── package.json                # Scripts, dependencies, Node engine
├── package-lock.json           # Reproducible installs (committed)
├── postcss.config.mjs          # Tailwind/PostCSS pipeline
├── tailwind.config.ts          # Colors, fonts, animations
├── tsconfig.json               # TypeScript configuration
└── README.md                   # This document
```

### What each important file owns

| File | Responsibility |
| --- | --- |
| `apps-script/Code.gs` | All backend actions, validation, hashing, rate limits, sheet access |
| `src/lib/appsScript.ts` | The only place that reads backend environment variables |
| `src/lib/validation.ts` | Rules shared by the registration form and the register API |
| `src/lib/api.ts` | Prevents malformed JSON from causing 500 errors |
| `src/app/page.tsx` | Server-renders the homepage from live config |
| `src/app/register/page.tsx` | Loads config, renders the wizard and lookup |
| `src/app/manager/page.tsx` | Entire control-room UI and its fetch calls |
| `scripts/check-backend.mjs` | Standalone health check with masked endpoint output |
| `next.config.mjs` | `X-Frame-Options`, nosniff, referrer policy, HSTS and CSP in production |

---

## Prerequisites

Before setup, you need:

1. **Node.js 20.9 or newer** and npm.
   ```bash
   node --version
   npm --version
   ```
2. A **Google account** that can create a Google Sheet and Apps Script project.
3. A **private Google Spreadsheet** (do not share it publicly). The Apps Script project must be bound to this sheet.
4. A **Google Apps Script deployment** of type **Web app**.
5. A place to host Next.js (Vercel is the simplest) for production, or a local machine for testing.
6. The ability to set environment variables in the hosting provider.

Optional but useful:

- A code editor with TypeScript support.
- `curl` or PowerShell for manual API checks.
- Git and a GitHub account for version control.

---

## Environment Variables

All variables are **server-only**. Do not prefix them with `NEXT_PUBLIC_`.

| Variable | Required | Used by | Purpose |
| --- | --- | --- | --- |
| `APPS_SCRIPT_URL` | Yes | Next.js server | Full Apps Script Web App URL ending in `/exec`. Must contain the **deployment ID** (`AKfycb...`), not the Script ID. |
| `APPS_SCRIPT_INTERNAL_SECRET` | Yes | Next.js server | Sent to Apps Script as `internalSecret`. Must exactly equal the Script Property `INTERNAL_API_SECRET`. |
| `COOKIE_SIGNING_SECRET` | Yes in production | Next.js server | HMAC key for manager/player session cookies and OAuth state. Never sent to Google Apps Script. |
| `ACCOUNT_APP_URL` | For password resets | Next.js server | Canonical public HTTPS origin used to create password-reset links. |
| `GOOGLE_OAUTH_CLIENT_ID` | For Google sign-in | Next.js server | Google OAuth web-client ID. |
| `GOOGLE_OAUTH_CLIENT_SECRET` | For Google sign-in | Next.js server | Google OAuth client secret. Keep private. |
| `GOOGLE_OAUTH_REDIRECT_URI` | For Google sign-in | Next.js server | Exact registered callback URL, normally `/api/account/google`. |
| `ABLY_API_KEY` | No | Next.js server | Enables leaderboard WebSocket push. Keep private; client tokens are restricted to subscribe on the public leaderboard channel. Without it, the 8-second polling fallback remains active. |

### Rules that prevent most outages

- **Never reuse the deployment ID as a secret.** Deployment IDs are public identifiers. Secrets must be long random values.
- **No quotes or trailing spaces** in the values. The app trims whitespace, but a mismatched value will still fail authentication.
- **Changing `.env.local` requires restarting `npm run dev`.** Next.js reads env files at startup.
- **Generate two different secrets**, one for Apps Script and one for cookies:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
  Run it twice.
- **Production hosts need their own values.** A Vercel deployment does not read your local `.env.local`.
- **Never commit `.env.local`.** Only `.env.example` belongs in Git.
- For Ably, create a server API key restricted to `publish` and `subscribe` on `bbc-leaderboard-public`, then set it as `ABLY_API_KEY` locally and in Vercel. The website issues browser tokens with `subscribe` permission only.

### What is safe to expose

| Value | Safe in chat/screenshots? | Notes |
| --- | --- | --- |
| Deployment ID (`AKfycb...`) | Yes | Public identifier, but still avoid unnecessary posting |
| `/exec` URL | Yes | Public endpoint; authentication is still required |
| Script ID (`1pqb...`) | Generally yes | Identifies the project; not a secret |
| `APPS_SCRIPT_INTERNAL_SECRET` | **No** | Grants API access |
| `COOKIE_SIGNING_SECRET` | **No** | Allows forging manager/player cookies |
| `ABLY_API_KEY` | **No** | Server-side Ably publish/token key |
| Manager password | **No** | — |
| Spreadsheet contents | **No** | Contains phone numbers and payment data |

---

## Local Development Setup

### 1. Install dependencies

```bash
npm install
```

For a clean, lockfile-exact install (recommended for CI and production):

```bash
npm ci
```

### 2. Create the local environment file

Copy the template:

```powershell
Copy-Item .env.example .env.local
```

Then edit `.env.local` and fill the required values. Add `ABLY_API_KEY` if you want WebSocket updates locally:

```dotenv
APPS_SCRIPT_URL=https://script.google.com/macros/s/REPLACE_WITH_DEPLOYMENT_ID/exec
APPS_SCRIPT_INTERNAL_SECRET=replace_with_a_long_random_secret
COOKIE_SIGNING_SECRET=replace_with_another_long_random_secret
ACCOUNT_APP_URL=https://your-domain.example
GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=
GOOGLE_OAUTH_REDIRECT_URI=https://your-domain.example/api/account/google
ABLY_API_KEY=
```

### 3. Prepare the Google side

Follow [Google Sheets and Apps Script Setup](#google-sheets-and-apps-script-setup). The website will render a setup message until the backend URL and secret are valid.

### 4. Start the development server

```bash
npm run dev
```

Open:

- Public site: `http://localhost:3000`
- Registration: `http://localhost:3000/register`
- Organizer login: `http://localhost:3000/manager/login`

### 5. Verify the backend connection

```bash
npm run check:backend
```

Expected output includes:

```text
OK: backend is reachable, authenticated, and returned public.getConfig.
Tournament: <name>; registration: <status>
```

The script masks the deployment ID in its output and never prints either secret.

### 6. Make a change and verify it

1. Edit a config value in the manager dashboard (or the `TOURNAMENT_CONFIG` sheet).
2. Refresh `/` — the homepage is `force-dynamic`, so it re-reads the sheet on every request.
3. If a backend code change was made, redeploy Apps Script and run `npm run check:backend` again.

## Google Sheets and Apps Script Setup

This is the part that turns a spreadsheet into the website's backend. Do it once per tournament.

### 1. Create the spreadsheet

1. Sign in to Google with the organizer account.
2. Create a new Google Sheet named something like `FF Tournament Database`.
3. Keep it **private**. Do not use “Anyone with the link”.
4. The sheet must be the one the Apps Script project is bound to, because the code calls `SpreadsheetApp.getActiveSpreadsheet()`.

### 2. Open the bound Apps Script editor

In the spreadsheet:

**Extensions → Apps Script**

A new script project opens, bound to this sheet. Its Script ID is visible under **Project Settings**. The Script ID is not the deployment ID.

### 3. Paste and save the backend

1. Open `apps-script/Code.gs` from this repository.
2. Copy the entire file.
3. In the Apps Script editor, select all existing placeholder code and replace it with the copied code.
4. Click **Save** (disk icon).
5. Confirm the file is named `Code.gs` (or any name; only the content matters).

### 4. Create the sheets and default configuration

In the editor's function dropdown, select `setupTournamentSheets`, then click **Run**.

- The first run asks for authorization. Review the permissions and allow access to the spreadsheet.
- The function creates these six sheets if missing:
  - `TOURNAMENT_CONFIG`
  - `TEAM_REGISTRATIONS`
  - `PAYMENT_RECORDS`
  - `ROOM_CREDENTIALS`
  - `MANAGER_ACCOUNTS`
  - `MANAGER_LOGS`
- It writes the exact headers, freezes row 1, and fills default configuration **only if the config sheet has no data rows**.
- It inserts one empty room row with a default release time of `2026-12-20T19:45:00+06:00`.

Re-running the setup is safe: it rewrites headers and adds missing sheets, but it does not overwrite existing config rows.

### 5. Set the gateway secret

1. In the Apps Script editor, open **Project Settings** (gear icon).
2. Scroll to **Script Properties**.
3. Add:
   - **Key:** `INTERNAL_API_SECRET`
   - **Value:** the same value as `APPS_SCRIPT_INTERNAL_SECRET` in `.env.local` (a long random string; not the deployment ID).
4. Click **Save script properties**.

This property is read on every `doPost`. If it is missing or does not match, the backend returns:

```json
{ "ok": false, "error": "Unauthorized gateway request." }
```

### 6. Create the first manager account

In the Apps Script editor, run this once, with your real values:

```javascript
createManagerAccount('organizer@example.com', 'a-strong-password-of-10-plus-characters', 'OWNER');
```

Rules:

- Email is normalized to lowercase.
- Password must be at least 10 characters.
- Role defaults to `ADMIN` if omitted; `OWNER`, `ADMIN`, and `MANAGER` are all accepted as labels.
- The account is written to `MANAGER_ACCOUNTS` with a random salt and an iterated SHA-256 hash.
- Do not leave the plaintext password saved in the editor. After running, remove that line from the code and save.
- To disable an account, set its `active_flag` to something other than `TRUE`.
- To add more managers, run the same function with a different email.

> The password is never stored in plain text. There is no password-reset UI; create a new account or replace the hash row if a password is lost.

### 7. Deploy as a Web App

1. Click **Deploy → New deployment**.
2. Select type **Web app**.
3. Set:
   - **Description:** e.g. `Tournament API v1`
   - **Execute as:** **Me** (the organizer account that owns the sheet)
   - **Who has access:** **Anyone**
4. Click **Deploy**.
5. Authorize if prompted.
6. Copy the **Web app URL**. It looks like:
   ```text
   https://script.google.com/macros/s/AKfycb.../exec
   ```

This URL contains the **deployment ID**, which starts with `AKfycb`. It is different from the Script ID (which usually starts with `1`).

### 8. Connect the website

Set in `.env.local`:

```dotenv
APPS_SCRIPT_URL=https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec
APPS_SCRIPT_INTERNAL_SECRET=<same value as INTERNAL_API_SECRET>
COOKIE_SIGNING_SECRET=<a different long random value>
```

Restart the dev server, then run:

```bash
npm run check:backend
```

### 9. Deploying backend changes later

When `Code.gs` changes:

1. Paste the new code into the editor and **Save**.
2. Go to **Deploy → Manage deployments**.
3. Click the edit (pencil) icon on the **existing** Web App deployment.
4. Choose **New version**.
5. Click **Deploy**.

This keeps the same `/exec` URL. Creating a *new deployment* instead produces a *different* URL and leaves the old one running old code.

### 10. Optional: set the project timezone

The code writes ISO-8601 UTC timestamps (`new Date().toISOString()`), and the UI formats the tournament start in `Asia/Dhaka`. If you want the Apps Script editor's own date functions to align with Dhaka time:

**Project Settings → Time zone → (GMT+06:00) Dhaka**

This is not required for the current ISO-based logic, but it avoids confusion when reading logs.

---

## Google Sheets Data Model

The spreadsheet has six sheets. Treat the headers as a contract: the backend reads columns by index, so **do not reorder or rename columns** unless you also change `Code.gs`.

### `TOURNAMENT_CONFIG`

| Column | Header | Meaning |
| --- | --- | --- |
| A | `key` | Configuration key (exact names in Appendix B) |
| B | `value` | Current value, always stored as text |
| C | `updated_time` | ISO timestamp of the last change |
| D | `updated_by` | `SYSTEM_INIT` or the manager email |

Each key is one row. The backend converts values to numbers or lists where needed.

### `TEAM_REGISTRATIONS`

| Column | Header | Meaning |
| --- | --- | --- |
| A | `registration_id` | `REG-<MODE>-<12 hex>`, e.g. `REG-SQ-A1B2C3D4E5F6` |
| B | `team_code_hash` | SHA-256 hex used to verify a Team Code during status and room lookup |
| C | `mode` | `SOLO`, `DUO`, or `SQUAD` |
| D | `team_name` | Team name; for SOLO this is the player's IGN |
| E | `leader_name` | Captain / registrant name |
| F | `leader_phone` | Normalized Bangladesh phone, e.g. `01712345678` |
| G | `players_json` | JSON array: `[{"name":"...","uid":"..."}, ...]` |
| H | `sub_name` | Optional substitute IGN (empty if none) |
| I | `sub_uid` | Optional substitute UID (empty if none) |
| J | `status` | Registration status, mirrored from the payment decision |
| K | `created_time` | ISO timestamp |
| L | `updated_time` | ISO timestamp of the last status change |
| M | `team_code` | Private Team Code shown after registration and available to organizers |

**Column letters:** A through M. Keep this spreadsheet private; column M contains raw Team Codes.

### Preserve leading zeroes in phone numbers

Google Sheets may interpret a phone number as a number and drop its leading `0`. The Apps Script now stores phone and numeric-identifier fields as text. After updating `Code.gs`, run `fixLeadingZeroPhoneNumbers()` once from the Apps Script editor to repair valid existing leader, sender, bKash, and Nagad numbers. A 10-digit Bangladesh number such as `1894582909` is restored as `01894582909`.

### `PAYMENT_RECORDS`

| Column | Header | Meaning |
| --- | --- | --- |
| A | `payment_id` | `PAY-<16 hex>` |
| B | `registration_id` | Links to `TEAM_REGISTRATIONS.registration_id` |
| C | `method` | `BKASH` or `NAGAD` |
| D | `sender_phone` | Normalized sender number |
| E | `transaction_id` | Uppercase alphanumeric TrxID, 6–20 characters |
| F | `amount` | Expected entry fee in BDT (server-verified) |
| G | `status` | `PENDING`, `APPROVED`, or `REJECTED` |
| H | `submitted_time` | ISO timestamp |
| I | `reviewed_time` | ISO timestamp set on decision (empty while pending) |
| J | `manager` | Email of the manager who decided (empty while pending) |
| K | `rejection_reason` | Reason text for rejected claims (empty otherwise) |

**Column letters:** A through K.

### `ROOM_CREDENTIALS`

This sheet holds exactly **one** room record in **row 2**. Row 1 contains headers.

| Column | Header | Meaning |
| --- | --- | --- |
| A | `room_id` | Custom room ID |
| B | `password` | Custom room password |
| C | `release_time` | ISO timestamp with offset, e.g. `2026-12-20T19:45:00+06:00` |
| D | `update_time` | ISO timestamp of the last update |
| E | `updater` | Manager email |

If the sheet has no second row, the backend treats all values as empty.

### `MANAGER_ACCOUNTS`

| Column | Header | Meaning |
| --- | --- | --- |
| A | `manager_id` | `MGR-<16 hex>` |
| B | `email` | Lowercase login email |
| C | `password_hash` | Iterated SHA-256 hash (1,500 rounds with salt) |
| D | `salt` | Random 64-character hex salt |
| E | `role` | `OWNER`, `ADMIN`, or `MANAGER` |
| F | `active_flag` | `TRUE` to allow login; anything else disables the account |
| G | `created_time` | ISO timestamp |

### `MANAGER_LOGS`

| Column | Header | Meaning |
| --- | --- | --- |
| A | `log_id` | `LOG-<12 hex>` |
| B | `manager` | Manager email or `SYSTEM_INIT` |
| C | `action` | `LOGIN`, `PAYMENT_APPROVED`, `PAYMENT_REJECTED`, `UPDATE_CONFIG`, `UPDATE_ROOM`, `EXPORT_CSV`, `CREATE_MANAGER` |
| D | `target` | Payment ID, sheet name, manager ID, or registration ID |
| E | `details` | Human-readable summary |
| F | `timestamp` | ISO timestamp |

The dashboard shows the **last 40** rows, newest first.

### Data rules and invariants

- **One registration per phone per mode.** A rejected registration frees the phone to register again in that mode.
- **Transaction IDs are globally unique.** A TrxID already present in `PAYMENT_RECORDS` is rejected, even if the earlier claim was rejected.
- **Slot counts exclude rejected registrations.** Pending and approved both consume a slot.
- **A SQUAD roster has exactly 4 starting players** and may have 0 or 1 substitute.
- **A DUO roster has exactly 2 players; SOLO has exactly 1.**
- **Free Fire UIDs are 8–12 digits.** Duplicate UIDs within a roster are rejected; a substitute UID must differ from all starters.
- **Bangladesh phone numbers** accept `01[3-9]XXXXXXXX` or `8801[3-9]XXXXXXXX`; they are stored in local `01...` form.
- **Transaction IDs** are uppercased and must match `[A-Z0-9]{6,20}`.
- **Config values are text in the sheet.** Numbers are parsed by the backend when read.
- **Team Code storage:** a SHA-256 hash is used for lookup verification, and the raw code is kept in column M of the private sheet for organizer access. Registrations created before that column was added have no recoverable raw code.

---

## Tournament Configuration Reference

These are the exact keys accepted by `manager.updateConfig`. Any other key is ignored.

| Key | Default | Format | What it controls |
| --- | --- | --- | --- |
| `tournament_name` | `Baliadangi BOOYAH Cup R1` | Text | Page title, navbar, hero, footer |
| `organizer_name` | `Bengal Esports Community` | Text | “Hosted by” label |
| `description` | Community tournament sentence | Text | Hero description |
| `registration_status` | `OPEN` for new sheets; stored values may also be `CLOSED` or legacy `SETUP` | Manager UI: `OPEN` or `CLOSED`; public responses recognize `OPEN`, `CLOSED`, or `SETUP` | Whether registration is accepted; only `OPEN` accepts new teams |
| `tournament_start_iso` | `2026-12-20T20:00:00+06:00` | ISO 8601 with offset | Match date and countdown target |
| `enabled_modes` | `SOLO,DUO,SQUAD` | Comma-separated | Modes shown and accepted |
| `entry_fee_solo` | `100` | Integer BDT | SOLO fee and server-side amount check |
| `entry_fee_duo` | `200` | Integer BDT | DUO fee and server-side amount check |
| `entry_fee_squad` | `400` | Integer BDT | SQUAD fee and server-side amount check |
| `max_slots_solo` | `48` | Integer | SOLO capacity |
| `max_slots_duo` | `24` | Integer | DUO capacity |
| `max_slots_squad` | `12` | Integer | SQUAD capacity |
| `prize_pool` | `10,000 BDT` | Display text | Hero prize-pool card |
| `bkash_number` | empty | Text | Public bKash number and payment instructions |
| `nagad_number` | empty | Text | Public Nagad number |
| `payment_instructions` | Send Money text | Text | Payment guidance |
| `payment_instructions_bn` | empty | Text | Bengali payment guidance; used when Bengali is selected and non-empty |
| `rules_text` | Three numbered rules | Multiline text | Rules panel |
| `rules_text_bn` | empty | Multiline text | Bengali rules; used when Bengali is selected and non-empty |
| `contact_info` | Discord/WhatsApp placeholder | Text | Support contact panel |
| `announcement` | Welcome message | Text | Announcement banner; hidden when empty |
| `announcement_bn` | empty | Text | Bengali announcement; used when Bengali is selected and non-empty |
| `news_posts` | `[]` | JSON array | News feed; public configuration filters unpublished, hidden, and expired posts |
| `news_ticker_text` | empty | Text, max 280 characters | Custom scrolling message on `/news`; edit from Control Room → News & Updates |
| `news_ticker_text_bn` | empty | Text, max 280 characters | Bangla ticker message; shown when Bangla is selected |
| `hero_banner_url` | empty | `https://...` or `/images/...` | Hero background image |
| `event_logo_url` | empty | `https://...` or `/images/...` | Navbar logo |

### Behavior of `registration_status`

| Value | Homepage badge | Registration form | Backend acceptance |
| --- | --- | --- | --- |
| `OPEN` | REGISTRATION OPEN | Enabled | Accepts registrations while slots remain |
| `CLOSED` | REGISTRATION CLOSED | Shows closed message | Rejects with “Registration is currently closed.” |
| `SETUP` | SETUP | Shows setup-in-progress message | Rejects with “Registration is currently closed.” |

> The live deployment currently reports `SETUP`. Set `registration_status` to `OPEN` and configure `bkash_number` and `nagad_number` before announcing registration.

### Time formats

- Use ISO 8601 with an explicit offset for all event and room times:
  - `2026-12-20T20:00:00+06:00`
  - `2026-12-20T19:45:00+06:00`
- The homepage formats the start time in `Asia/Dhaka` and labels it `(BST / UTC+6)`.
- The countdown uses the browser's clock while registration is `OPEN`; it shows zero in every unit for `CLOSED` or `SETUP`.
- While open, a device with a wrong clock will show a wrong countdown even though the server data is correct.
- Room release comparison uses `Date.parse(releaseTime)` in Apps Script and the server clock.

## Page-by-Page Behavior

### `/` — Public homepage

**Rendering:** server component, `export const dynamic = 'force-dynamic'` (fresh sheet data on every request).

Three possible states:

1. **Backend not configured** — if `APPS_SCRIPT_URL` or `APPS_SCRIPT_INTERNAL_SECRET` is missing, the page shows “Event Information Coming Soon” with an Organizer Control Room link. No upstream call is attempted.
2. **Backend error** — if the config call fails, the page shows “Tournament Feed Temporarily Unavailable” plus a safe error message. The actual cause is logged on the server and can be diagnosed with `npm run check:backend`.
3. **Normal** — renders:
   - `Navbar` with tournament name and optional logo; the three primary links show as icon-and-text links on larger screens and an accessible dropdown on phones
   - `HeroBanner` with status badge, organizer, name, description, primary CTA, prize pool, remaining slots, Dhaka-formatted kickoff time, and a live countdown only while registration is open
   - Icon-only English/Bengali switcher; preference is saved in the `bbc-language` cookie
   - Announcement banner using English text in EN mode and `announcement_bn` in BN mode, with English fallback if no Bengali text is saved
   - Three mode cards with fee, description, registered/max, slots left, and a Register button when eligible
   - Rules panel
   - Payment and support panel with bKash/Nagad numbers
   - Footer with the “not affiliated with Garena” disclaimer and organizer login link

The homepage never writes data.

`rules_text_bn` is shown in the rules panel while BN is selected. `payment_instructions_bn` is shown in the registration payment step while BN is selected. The matching English fields remain visible in EN mode; if a Bengali field is empty, its English value is used as a fallback. These three bilingual content fields are edited and saved from the manager's Live Tournament Configuration form.

### `/news` — News & Updates

- The feed reads `news_posts` from the existing `CONFIG` sheet and sorts pinned posts first, followed by newest posts.
- The scrolling strip uses `news_ticker_text` or `news_ticker_text_bn` for the selected language; if the selected language's field is empty, it falls back to the English message, then post headlines, then the empty-feed message. Managers edit both from the News & Updates tab in the Control Room.
- Enter Bangla title and description alongside each post's English text. The News page displays the matching version for the selected language and falls back to English when the Bangla field is empty.
- Scheduled, hidden, and expired posts are omitted from public results; authenticated managers create and manage posts from the News & Updates tab inside the Control Room. The public `/news` page never shows management controls.
- Post changes are validated in the Apps Script backend. The link preview endpoint requires a signed manager session and rejects private network addresses.
- Posts are stored as JSON in the existing configuration sheet, so no new sheet or database service is required. The backend supports up to 100 posts and limits the JSON value to 45,000 characters.
- To use another database later, replace the `news_posts` read/write in `apps-script/Code.gs` with a repository for that database, retaining the post fields and manager-session checks. Keep the public response limited to visible posts.
- Paste a Facebook page/post URL to fetch its title and Open Graph preview image. The feed stores only that image URL with the post; managers do not upload or select image files.
- Public News cards request images through the site image relay using the saved post ID. If the saved preview URL is empty or expired, the relay asks Apps Script to load that published post from `news_posts`, re-fetch its Facebook Open Graph image with `UrlFetchApp`, and return the image bytes. This fallback requires deploying the updated `apps-script/Code.gs`; Apps Script must be authorized to make external requests. It does not require storing image files in the Sheet.
- Facebook may block metadata previews for some private or restricted pages. When no preview can be read, the post still gets a fallback headline and can be published without a cover image.

### `/rules` — Published Rulebook

- The public page reads only the published bilingual copy; draft edits are private to organizers. The page uses the existing site language preference, and `?lang=en` / `?lang=bn` updates that same preference.
- The Rulebook tab in `/manager` edits page settings, visible sections, and ordered content blocks. Use **SAVE DRAFT** to persist unpublished changes, **PREVIEW** to inspect them, and **PUBLISH** to increment the version and create a history snapshot. Restoring a historical version only replaces the draft.
- Paragraph, list, callout, formula, table, and linked-scoring blocks are supported. Linked scoring reads the existing `LB_Scoring` configuration; table cells and other text fall back to the other language when one translation is missing.
- The contents list is sticky on desktop and mobile. **Download PDF** generates a high-contrast, multi-page PDF directly in the selected language without opening the print dialog; no static PDF is stored.
- The registration wizard requires players to acknowledge the Rulebook before submission. The agreement opens `/rules` in a new tab; registration/payment validation remains server-authoritative.
- Public Rulebook content is cached for 60 seconds and its cache is invalidated on publish, so updates appear immediately after a successful publish. No new environment variables are required.

### `/register` — Registration and status lookup

**Rendering:** server component that fetches config; the interactive sections are client components.

- If the backend is unavailable or config fails, a registration-unavailable message is shown. `StatusLookup` remains available so existing teams can still check status and room credentials.
- When configuration is available, the wizard is shown only when `registrationStatus` is `OPEN`.
  - `CLOSED` shows a closed message.
  - `SETUP` shows a setup-in-progress message.
- After registration, players can copy the Team Code or download a text receipt. The approved-team PDF remains available from status lookup.
- Team and payment validation runs per field on blur and again as the user edits a touched field. A step cannot advance with invalid data; errors are shown under their fields in the current locale. Earlier-step server errors return the player to that step.
- Team/player details and the current step are saved in tab-scoped `sessionStorage` and restored after a refresh. Sender phone and Transaction ID are intentionally excluded; re-enter them after a refresh. The draft is removed after successful registration.
- Player-facing interface labels and the approved-team PDF support English and Bengali. The stylized BOOYAH hero/footer artwork and brand headings remain English.

#### Registration wizard steps

| Step | Title | What the player does |
| --- | --- | --- |
| 1 | Select Mode & Roster | Picks an enabled mode; enters team name (DUO/SQUAD), captain name, captain phone, each player's IGN and UID, and optional SQUAD substitute |
| 2 | Review Team Details | Reviews the roster and fee before continuing |
| 3 | Submit Payment Claim | Sees the official bKash/Nagad numbers, sends money externally, then enters payment method, sender phone, and transaction ID |
| 4 | Registration Submitted | Sees registration ID, payment ID, amount, and the one-time Team Code with a copy button |

The amount is not user-editable: it comes from the live config for the selected mode. The server independently verifies it.
Before submission, the player must check the required agreement to read and follow the Rulebook; the link opens `/rules` in a new tab.

#### Status lookup

Inputs:

- **Team Code** — case-insensitive, formatted like `FF-ABCD-EFGH`.
- **Registered phone** — the captain's number used at registration.

The result shows:

- Registration ID and mode
- Team name and payment badge
- Rejection reason when rejected
- Payment method, amount, and TrxID
- Registered roster and substitute
- Room unlock state

#### Room credential reveal

The room panel behaves as follows:

| Condition | Result |
| --- | --- |
| Payment not approved | Locked message; no request is useful |
| Approved but before release time | “Room credentials have not been released yet.” |
| Approved, released, but room ID/password empty | “Organizers have not posted the room ID and password yet.” |
| Approved, released, and populated | Shows Room ID and Password |

The reveal is a separate POST (`/api/public/room`), so the credentials are not included in the initial status response.

### `/manager/login` — Organizer login

- Client-rendered form with email and password.
- Calls `POST /api/manager/login`.
- On success, the server sets the `ff_mgr_session` cookie and the browser navigates to `/manager`.
- On failure, displays the upstream message (e.g. “Invalid manager credentials.” or “Manager account is disabled.”).
- In production, if `COOKIE_SIGNING_SECRET` is missing, login returns **503** and is disabled entirely (fail-closed).
- There is no public sign-up, password reset, or email verification.

### `/manager` — Organizer control room

- Client component. On load it calls `GET /api/manager/overview`.
- A **401** redirects to `/manager/login`.
- Shows summary cards: pending review, approved teams, and slots used per mode.
- Four tabs:
  1. **Teams & Payments**
  2. **Room Credentials**
  3. **Event Settings & Announcements**
  4. **Audit Logs**
- Refresh button re-fetches the overview from the sheet.
- Logout calls `POST /api/manager/logout`, which clears the cookie and the server-side cache session, then returns to login.

There is no server-side route guard on the page itself. The page is a shell; all sensitive data comes from protected API routes. A visitor without a cookie sees the redirect behavior after the overview call returns 401.

---

## End-to-End Workflows

### Workflow 1: A player registers

```text
Organizer sets registration_status = OPEN and payment numbers
        │
Player opens /register
        │
Selects mode → team/roster → review → payment claim
        │
Browser validates the current step and checks names, captain phone, and slots as fields are blurred
        │
POST /api/public/register
        │
Next.js validates again and calls Apps Script public.register
        │
Apps Script:
  rate limit (10 / IP / 10 min)
  script lock
  registration_status must be OPEN
  mode must be enabled
  team/player names and UIDs
  captain and sender phone format
  payment method + sender phone + TrxID
  Rulebook agreement
  amount == configured fee
  slots remaining
  phone not already active in this mode
  team/IGN names not already in use
  TrxID not already used
        │
Writes TEAM_REGISTRATIONS (status PENDING)
Writes PAYMENT_RECORDS (status PENDING)
Returns raw Team Code once
        │
Player saves Team Code
```

Validation errors return `{ field, code, message }` items and render under their matching fields; errors for team/roster fields return to step 1 and payment fields remain on step 3. Availability checks use `POST /api/public/registration-availability`. Network/server failures show a retry message without clearing the saved draft.

The [registration validation manual test list](./docs/registration-validation-manual-tests.md) covers step gating, name/slot checks, refresh restoration, Bengali, and mobile accessibility.

What can go wrong and what the player sees:

| Cause | Message |
| --- | --- |
| Registration closed or setup | Localized message under the mode selector |
| Mode full | Localized message under the mode selector, checked on selection and submission |
| Team/IGN name already used | Localized message under that name field, checked on blur and submission |
| Invalid phone, UID, or Transaction ID | Localized message under the relevant field |
| TrxID reused or amount changed | Localized message under the Transaction ID or fee field |
| Too many attempts | “Too many requests. Please wait a few minutes and try again.” |

### Workflow 2: An organizer verifies a payment

```text
Player sends bKash/Nagad money and submits TrxID
        │
Organizer opens the bKash/Nagad statement and matches:
  amount, sender number, TrxID, time
        │
Manager dashboard → Teams & Payments → Approve
        │
POST /api/manager/decision
  cookie signature verified → raw session token extracted
        │
Apps Script manager.decidePayment:
  session required
  script lock
  decision must be APPROVED or REJECTED
  rejection requires a reason
  payment row updated: status, reviewed_time, manager, reason
  registration row updated: status + updated_time
  audit log appended
        │
Player status lookup now shows APPROVED or REJECTED
```

Notes:

- The UI asks for confirmation before approving and prompts for a reason before rejecting.
- The backend allows changing a previous decision (for example, approving after a mistaken rejection). It does not keep decision history beyond the audit log entry; the row shows only the latest state.
- Approval and rejection do not move money. They only record the organizer's judgment.
- Slot counts update automatically because they count every non-rejected registration.

Decision transitions:

| Current | Action | Result | Slot effect |
| --- | --- | --- | --- |
| `PENDING` | Approve | `APPROVED` | Remains occupied |
| `PENDING` | Reject | `REJECTED` | Freed |
| `APPROVED` | Reject | `REJECTED` | Freed |
| `REJECTED` | Approve | `APPROVED` | Occupied again, if a slot is available |

The backend does not re-check the slot cap when a rejected team is re-approved. If the mode filled in the meantime, an organizer can temporarily exceed the configured cap. Verify capacity before reversing a rejection.

### Workflow 3: An organizer publishes room credentials

```text
Manager dashboard → Room Credentials
  Room ID
  Password
  Release Time (ISO with +06:00)
        │
POST /api/manager/room → manager.updateRoom
        │
ROOM_CREDENTIALS row 2 overwritten
Audit log appended
        │
Players: /register → status lookup
  approved + release time passed → Retrieve Room ID & Password
        │
POST /api/public/room → public.getRoom
  credential match required
  payment must be APPROVED
  current time must be >= release time
  room ID and password must be non-empty
        │
Credentials returned
```

Recommended practice: set the release time 10–15 minutes before match start, and post the credentials before going live so the endpoint is ready the moment the time passes.

### Workflow 4: An organizer changes event settings

```text
Manager dashboard → Event Settings & Announcements
  edit English and optional Bengali fields → Publish Changes to Live Site
        │
POST /api/manager/config → manager.updateConfig
        │
Only the 25 allowed keys are written
Image URLs must be HTTPS or /images/...
Each changed key gets updated_time and updated_by
Audit log appended
        │
Homepage and registration page reflect changes on next request
```

### Workflow 5: An organizer exports data

```text
Teams & Payments → choose mode/status filters → Export CSV
        │
GET /api/manager/export?mode=...&status=...
        │
Cookie verified → manager.exportCsv
        │
Overview data is filtered server-side and converted to CSV
Audit log records the export and row count
        │
Browser downloads tournament-teams-<mode>-<timestamp>.csv
```

The CSV includes registration ID, mode, team name, leader name/phone, roster with IGN:UID, substitute, payment method, sender phone, TrxID, amount, status, and created time. All fields are quoted and internal quotes are doubled.

### Workflow 6: Manager session lifecycle

```text
Login:
  email + password → Apps Script checks hash
  → random 96-character hex token
  → CacheService SESSION_<token> for 4 hours
  → Next.js signs token with HMAC-SHA256
  → Set-Cookie ff_mgr_session=<token>.<signature>
     HttpOnly; SameSite=Strict; Secure in production; 4-hour maxAge

Each manager API call:
  cookie → verify signature (timing-safe)
  → raw token → sessionToken in Apps Script body
  → CacheService lookup + expiry check

Logout:
  Apps Script removes SESSION_<token>
  Next.js deletes the cookie

Expiry:
  cache entry expires after 4 hours; the dashboard's next call gets 401
  and redirects to login
```

---

## Manager Dashboard Guide

### Summary cards

| Card | Meaning |
| --- | --- |
| Pending Review | Teams whose payment status is `PENDING` |
| Approved Teams | Teams whose payment status is `APPROVED` |
| Solo Slots | Non-rejected SOLO registrations / configured SOLO cap |
| Duo Slots | Non-rejected DUO registrations / configured DUO cap |
| Squad Slots | Non-rejected SQUAD registrations / configured SQUAD cap |

### Teams & Payments tab

- **Search** matches team name, registration ID, leader phone, and transaction ID (case-insensitive).
- **Mode filter:** All, SOLO, DUO, SQUAD.
- **Status filter:** All, PENDING, APPROVED, REJECTED.
- Each row shows team/mode/registration ID, captain and full roster, payment claim, status, and actions.
- **Approve** asks for confirmation; **Reject** requires a typed reason.
- Buttons for the current state are disabled, but the backend still accepts a state change if called directly.
- **Export CSV** respects the current mode and status filters.

### Room Credentials tab

- Room ID (free text, sanitized and limited to 40 characters).
- Password (free text, sanitized and limited to 40 characters).
- Release time (required, must parse as a date; use ISO with `+06:00`).
- Saving writes row 2 of `ROOM_CREDENTIALS` and logs the change.
- The UI note is accurate: credentials stay hidden until **both** approval and release time conditions are met.

### Event Settings & Announcements tab

Text inputs:

- Tournament name, organizer name
- Registration status (exact `OPEN`, `CLOSED`, or `SETUP`)
- Match start ISO
- Enabled modes (comma-separated)
- Prize pool display text
- Entry fees (SOLO/DUO/SQUAD)
- Max slots (SOLO/DUO/SQUAD)
- bKash number, Nagad number
- Hero banner URL, event logo URL

Text areas:

- Live announcement banner
- Event description
- Payment instructions
- Tournament rules
- Organizer contact/support info

Saving writes all submitted fields. The form is populated from the sheet, so refreshing shows the current values. If a key is missing from the sheet, the backend appends it.

### Leaderboard tab

Select the **Leaderboard** tab in `/manager` to manage tournament results. The standalone `/manager/leaderboard` manager route has been removed. The public `/leaderboard` page remains available to visitors:

- Switch between SOLO, DUO, and SQUAD modes.
- Add or delete tournament days from the Day tab strip.
- Add or delete matches inside the active day.
- Select a match map and assign the match to a tournament day.
- Add registered or manual entries to the match and record placements and kills.

### Rulebook tab

The Rulebook tab is lazy-loaded at `/manager?tab=rulebook`. It manages the draft independently of the other tabs:

1. Add, reorder, show/hide, or remove sections in the left panel; edit page settings there as well.
2. Select a section and add or reorder content blocks. Edit English and Bengali together; table cells support spreadsheet paste and row/column controls.
3. Use **PREVIEW** to open the organizer-only `/rules?preview=1` view in a separate tab.
4. **SAVE DRAFT** persists changes without changing public content. **PUBLISH** shows a summary, then publishes a new version and saves a snapshot. **Restore this version** loads the chosen snapshot into the draft; publish it separately to make it public.

The Apps Script source remains a single file, `apps-script/Code.gs`. After replacing it in the existing Apps Script project and deploying a new version of the existing Web App, run `setupRulebookSheets()` once. It creates the five Rulebook-only tabs and initializes the supplied bilingual content as both the editable draft and published version 1. The first public Rulebook or manager Rulebook request also performs this initialization if needed, including publishing a draft left by the earlier seed-only version. `importRulebookSeed()` is a guarded manual utility for an empty workbook; do not rerun it after sections exist. Future edits remain drafts until an organizer publishes them. Do not create a separate `.gs` file for the Rulebook seed.
- Save draft results, publish or unpublish a match, and reload values from Google Sheets.
- Edit placement points, kill point, BOOYAH bonus, penalty, and tiebreakers.
- View the live standings preview for the active day or all matches.
- Review leaderboard audit history for published-match and scoring changes.

The leaderboard manager uses Space Grotesk for readable controls. Display fonts such as Moonscape remain unchanged on the other public and manager pages.

Days are stored separately from matches, so empty days can be added or deleted. Deleting any day also deletes its matches and results, records published-match deletions in the audit history, and renumbers later days and matches. Deleting a day may leave a mode with no matches; add a day and then a match to start it again. Deploy the updated `apps-script/Code.gs` before using day management so the `LB_Days` sheet and day actions are available.

### Audit Logs tab

Displays the most recent 40 entries with time, manager, action, target, and details. Useful for answering “who approved this?” and “when did the room change?”.

### Practical operating sequence

1. Set tournament name, organizer, description, rules, contact, fees, slots, and modes.
2. Set bKash and Nagad numbers and payment instructions.
3. Keep `registration_status = CLOSED` while configuring and verifying payment numbers.
4. Set `registration_status = OPEN` when ready to accept teams.
5. Review payments daily; approve only after matching the statement.
6. Close registration (`CLOSED`) when slots are full or the deadline passes.
7. Enter room credentials and a release time before match day.
8. Export CSV as a backup before the match.
9. After the event, set `registration_status = CLOSED` and keep the sheet private.

## API Reference

The browser calls same-origin Next.js routes. Google sign-in temporarily redirects to Google for authorization, then the server validates the callback. The Apps Script API is never called from client code.

### Next.js public routes

#### `GET /api/public/config`

- **Auth:** none
- **Calls:** `public.getConfig`
- **200:** `{ ok: true, data: PublicTournamentConfig }`
- **503:** backend environment variables missing (`unconfigured: true`)
- **502:** upstream failure

Response shape:

```json
{
  "ok": true,
  "data": {
    "tournamentName": "Baliadangi BOOYAH Cup R1",
    "organizerName": "Bengal Esports Community",
    "description": "...",
    "registrationStatus": "OPEN",
    "tournamentStartIso": "2026-12-20T20:00:00+06:00",
    "enabledModes": ["SOLO", "DUO", "SQUAD"],
    "fees": { "SOLO": 100, "DUO": 200, "SQUAD": 400 },
    "maxSlots": { "SOLO": 48, "DUO": 24, "SQUAD": 12 },
    "registeredCounts": { "SOLO": 0, "DUO": 0, "SQUAD": 0 },
    "prizePool": "10,000 BDT",
    "bkashNumber": "",
    "nagadNumber": "",
    "paymentInstructions": "...",
    "rulesText": "...",
    "contactInfo": "...",
    "announcement": "...",
    "heroBannerUrl": "",
    "eventLogoUrl": ""
  }
}
```

#### `POST /api/public/check-registration`

- **Auth:** none (rate-limited by IP)
- **Calls:** `public.checkRegistration`
- **Body:** `{ "mode": "SQUAD", "leaderPhone": "01712345678" }`
- **200:** `{ ok: true, data: { alreadyRegistered: boolean } }`
- **400:** invalid mode or phone, or upstream rejection

This endpoint remains available for clients that need a captain-phone-only check. The registration wizard uses the field-scoped availability endpoint below; final registration repeats the phone check to prevent races.

#### `POST /api/public/registration-availability`

- **Auth:** none (rate-limited by IP in Apps Script)
- **Calls:** `public.checkRegistrationAvailability`
- **Body:** `{ "mode": "SQUAD", "field": "players.0.name", "value": "IGN One" }` (the field can also be `mode`, `teamName`, `leaderPhone`, or `subName`)
- **200:** `{ ok: true, data: { available: true } }`
- **400:** `{ ok: false, error, errors: [{ field, code, message }] }` for a closed/full/disabled mode or duplicate value
- **502:** backend/network failure

#### `POST /api/public/register`

- **Auth:** none (rate-limited by IP)
- **Calls:** `public.register`
- **Body:** registration submission (see below)
- **200:** `{ ok: true, data: { registrationId, paymentId, teamCode, mode, teamName, paymentStatus, amount } }`
- **400:** `{ ok: false, error, errors: [{ field, code, message }] }` for field validation/conflicts
- **502:** backend/network failure
- **400:** malformed JSON

Request body:

```json
{
  "mode": "SQUAD",
  "teamName": "Dhaka Phantoms",
  "leaderName": "Captain Name",
  "leaderPhone": "01712345678",
  "players": [
    { "name": "IGN One", "uid": "12345678" },
    { "name": "IGN Two", "uid": "12345679" },
    { "name": "IGN Three", "uid": "12345680" },
    { "name": "IGN Four", "uid": "12345681" }
  ],
  "subName": "Optional Sub",
  "subUid": "12345682",
  "paymentMethod": "BKASH",
  "senderPhone": "01712345678",
  "transactionId": "BHG78K9L2P",
  "amount": 400,
  "rulebookAccepted": true
}
```

`subName` and `subUid` are optional. If providing a substitute, include both a valid name and an 8–12 digit UID.

For SOLO, `teamName` is sent as the single player's IGN. For DUO/SQUAD it is the team name.

If the request has a valid signed player-account cookie, Apps Script associates the new registration with that account. Existing registrations remain unlinked.

#### `POST /api/public/status`

- **Auth:** none (rate-limited by IP)
- **Calls:** `public.lookupStatus`
- **Body:** `{ "teamCode": "FF-ABCD-EFGH", "leaderPhone": "01712345678" }`
- **200:** `{ ok: true, data: StatusLookupResult }`
- **400:** missing/invalid inputs
- **404:** no match, rate limited, or upstream rejection

Important: a 404 is used for both “no matching registration” and other lookup failures. Read the `error` string for the reason.

#### `POST /api/public/room`

- **Auth:** none (rate-limited by IP)
- **Calls:** `public.getRoom`
- **Body:** `{ "teamCode": "FF-ABCD-EFGH", "leaderPhone": "01712345678" }`
- **200:** `{ ok: true, data: { roomId, password, releaseTime } }`
- **400:** missing/invalid inputs
- **403:** wrong credentials, unapproved payment, unreleased time, or missing room data

### Next.js manager routes

All manager routes require a valid signed `ff_mgr_session` cookie. Missing or invalid cookie → **401** `{ ok: false, error: "Unauthorized" }`.

| Route | Method | Body / query | Calls | Success |
| --- | --- | --- | --- | --- |
| `/api/manager/login` | POST | `{ email, password }` | `manager.login` | 200 + `Set-Cookie` |
| `/api/manager/logout` | POST | — | `manager.logout` | 200 + cookie deleted |
| `/api/manager/overview` | GET | — | `manager.getOverview` | 200 overview data |
| `/api/manager/decision` | POST | `{ paymentId, decision, rejectionReason? }` | `manager.decidePayment` | 200 `{ ok: true }` |
| `/api/manager/config` | POST | `{ updates: { ... } }` | `manager.updateConfig` | 200 `{ ok: true }` |
| `/api/manager/room` | POST | `{ roomId, password, releaseTime }` | `manager.updateRoom` | 200 `{ ok: true }` |
| `/api/manager/export` | GET | `?mode=ALL&status=ALL` | `manager.exportCsv` | 200 CSV attachment |

Login-specific behavior:

- Production without `COOKIE_SIGNING_SECRET` → **503** and login is disabled.
- Missing email/password → **400**.
- Bad credentials, disabled account, rate limit, or upstream error → **401**.
- Success response contains only `{ email, role }`; the raw session token is never returned to JavaScript.
- Cookie: `ff_mgr_session`, `HttpOnly`, `SameSite=Strict`, `Path=/`, 4-hour `maxAge`, `Secure` in production.

### Player account routes

The browser sends account operations to `POST /api/account` with `{ action, payload }`. Passwords are processed with Node.js `scrypt`; Apps Script stores only the resulting hash and salt. The account cookie is HttpOnly and signed by `COOKIE_SIGNING_SECRET`; its random token is stored in Sheets as a hash.

Supported actions are `getSession`, `signUp`, `signIn`, `signOut`, `getProfile`, `saveProfile`, `listTeams`, `saveTeam`, `deleteTeam`, `listRegistrations`, `listHistory`, `listSessions`, `signOutOtherDevices`, `changePassword`, `deleteAccount`, `requestPasswordReset`, and `resetPassword`. Mutating requests reject cross-origin origins.

Google sign-in uses `GET /api/account/google` for both the OAuth start and callback. It is unavailable unless the Google OAuth variables are configured. The callback validates the ID-token signature and claims before account creation/linking; the raw Google token is never placed in the account cookie. Configure the provider and reset email as described in [Player Accounts](./docs/player-accounts.md).

Player session cookies last 14 days. Password changes revoke other sessions; password-reset links expire after 30 minutes and are single-use. Account deletion removes profile/team/activity data, revokes sessions, and leaves tournament records intact.

### Apps Script gateway contract

Every request is a POST with this JSON envelope:

```json
{
  "action": "public.getConfig",
  "internalSecret": "<APPS_SCRIPT_INTERNAL_SECRET>",
  "sessionToken": "",
  "clientIp": "203.0.113.10",
  "payload": {}
}
```

Every response uses this envelope:

```json
{ "ok": true, "data": {} }
```

or:

```json
{ "ok": false, "error": "Human-readable reason." }
```

Handled Apps Script responses are HTTP **200** even when `ok` is false, because `ContentService` does not set arbitrary HTTP status codes. The Next.js layer converts them into meaningful HTTP statuses for the browser.

The gateway checks the secret **before** routing the action. `doGet` always returns:

```json
{ "ok": false, "error": "GET method not permitted. Use authenticated POST gateway." }
```

### Apps Script actions

| Action | Session required | Payload | Data returned |
| --- | --- | --- | --- |
| `public.getConfig` | No | `{}` | Full public config + slot counts |
| `public.register` | No | Registration submission | IDs, Team Code, amount, pending status |
| `public.lookupStatus` | No | `teamCode`, `leaderPhone` | Registration, payment, room state |
| `public.getRoom` | No | `teamCode`, `leaderPhone` | `roomId`, `password`, `releaseTime` |
| `manager.login` | No | `email`, `password` | `sessionToken`, `email`, `role`, `expiresAt` |
| `manager.logout` | Token in body | — | `{ ok: true }` |
| `manager.getOverview` | Yes | — | Manager, config, room, slot counts, teams, last 40 logs |
| `manager.decidePayment` | Yes | `paymentId`, `decision`, `rejectionReason?` | `{ ok: true }` |
| `manager.updateConfig` | Yes | `updates` object | `{ ok: true }` |
| `manager.updateRoom` | Yes | `roomId`, `password`, `releaseTime` | `{ ok: true }` |
| `manager.exportCsv` | Yes | `mode`, `status` | `{ csv, count }` |

### Error codes produced by `src/lib/appsScript.ts`

These `code` values may appear in a failed `AppsScriptResponse`:

| Code | Meaning | Typical fix |
| --- | --- | --- |
| `NOT_CONFIGURED` | `APPS_SCRIPT_URL` or secret missing | Fill `.env.local` and restart |
| `INVALID_URL` | URL is not a valid HTTPS `/exec` URL | Copy the deployment URL again |
| `DEPLOYMENT_NOT_FOUND` | HTTP 404 | Use the current `/exec` URL, not the Script ID or `/dev` |
| `ACCESS_DENIED` | HTTP 401/403 or Google sign-in redirect | Set “Who has access: Anyone”, execute as owner |
| `METHOD_NOT_ALLOWED` | HTTP 405 | Deploy a version that contains `doPost` |
| `UNEXPECTED_REDIRECT` | Redirect without a usable Location | Use the direct `/exec` URL |
| `TOO_MANY_REDIRECTS` | Redirect loop | Check the URL and deployment |
| `SECRET_MISMATCH` | Upstream says “Unauthorized gateway request.” | Make the two secrets identical |
| `UNKNOWN_ACTION` | Upstream does not recognize the action | Deploy the latest `Code.gs` |
| `NON_JSON_RESPONSE` | HTML/Google page instead of JSON | Fix deployment access or URL |
| `INVALID_RESPONSE` | JSON lacks a boolean `ok` | Deploy the latest `Code.gs` |
| `TIMEOUT` | No response within 30 seconds | Check Apps Script executions |
| `NETWORK_ERROR` | DNS/TLS/connection failure | Check network and URL |
| `UPSTREAM_ERROR` | Other upstream failure | Read the server log and Apps Script log |

## Security Model

### Secrets and trust

| Secret | Where it lives | Who can see it | Rotation impact |
| --- | --- | --- | --- |
| `APPS_SCRIPT_INTERNAL_SECRET` / `INTERNAL_API_SECRET` | `.env.local` + Script Properties | Next.js server, Apps Script | Must rotate both sides together |
| `COOKIE_SIGNING_SECRET` | `.env.local` / host env | Next.js server only | Invalidates all manager cookies |
| Manager passwords | Hashed in `MANAGER_ACCOUNTS` | Nobody (one-way hash) | Reset by replacing the account/hash |
| Team Codes | Hash for verification; raw in private sheet | Player and organizers | Treat the raw code as a credential; keep the sheet private |
| Deployment ID / `/exec` URL | Config and browser network tab | Public | Not a secret; changing it requires updating `APPS_SCRIPT_URL` |

### Gateway authentication

- Every Apps Script POST must include `internalSecret`.
- The backend reads `INTERNAL_API_SECRET` from Script Properties on every request.
- If the property is missing, it logs a clear message and returns `Unauthorized gateway request.`
- If the value differs, it logs a mismatch message and returns the same generic error.
- Comparison uses a constant-time loop, so response timing does not reveal the matching prefix.
- The secret is never placed in a URL, cookie, HTML, client bundle, or log line.

### Session security

- Manager passwords are salted per user and hashed with 1,500 rounds of SHA-256.
- Login issues a 96-character random hex token (48 random bytes).
- The token is stored server-side in Apps Script `CacheService` as `SESSION_<token>` with a 4-hour lifetime.
- Next.js stores `<token>.<HMAC-SHA256>` in an `HttpOnly` cookie, so JavaScript cannot read it.
- `SameSite=Strict` prevents the cookie from being sent on cross-site requests.
- `Secure` is enabled in production, so the cookie only travels over HTTPS.
- On each request, Next.js verifies the HMAC with `crypto.timingSafeEqual`, then Apps Script checks the session exists and has not expired.
- Logout removes both the cookie and the server cache entry.
- There is no “remember me”, refresh token, or multi-device session list.

### Authorization

- Any active manager account can perform every manager action. There is no role-based permission split in the current code; `role` is informational.
- Manager API routes return 401 without a valid cookie. The dashboard page itself is a client shell and redirects after a 401.
- Public unauthenticated data is limited to the tournament configuration and slot counts. Status and room data additionally require a valid Team Code plus the registered phone.
- Team status requires both the Team Code and the registered phone.
- Room credentials require a valid team, an approved payment, a passed release time, and non-empty room fields.

### Input handling

- JSON bodies are parsed defensively. Malformed JSON returns 400 rather than 500.
- Manager mutation routes require a plain JSON object.
- Registration text is trimmed, newlines/tabs collapsed, length-limited, and stripped of leading `=`, `+`, `-`, or `@` before being written to Sheets. This reduces spreadsheet formula injection.
- Free Fire UIDs are digits only, 8–12 characters.
- Phone numbers are normalized to `01[3-9]XXXXXXXX`.
- Transaction IDs are uppercased and restricted to `[A-Z0-9]{6,20}`.
- Image URLs must be HTTPS or a local `/images/` path.
- The transaction amount must exactly equal the configured fee. The client cannot choose an arbitrary amount.
- UID, phone, and TrxID duplicates are rejected server-side.

### Rate limiting

Apps Script cache counters are best-effort and shared per script project:

| Bucket | Limit | Window |
| --- | --- | --- |
| Registration per IP | 10 | 10 minutes |
| Status lookup per IP | 12 | 5 minutes |
| Room lookup per IP | 15 | 5 minutes |
| Manager login per IP | 8 | 10 minutes |

The IP comes from `x-forwarded-for` (first value) on the Next.js side. On Vercel this is set by the platform. If the header is absent, all such requests share the `unknown` bucket. Clients can spoof the header only if they can reach the app without a trusted proxy overwriting it.

### Transport and browser hardening

`next.config.mjs` adds these headers to every route:

- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `poweredByHeader: false`

In production it also adds:

- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- A Content-Security-Policy with `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, HTTPS/data images, and `connect-src 'self'`

The CSP allows `'unsafe-inline'` for scripts and styles because Next.js injects inline bootstrap and style content. Tightening it with nonces is a possible future improvement.

### Residual risks to understand

- **Shared gateway secret:** anyone who obtains it can call every action, including manager actions if they also obtain a session token. Keep it out of screenshots, chat, logs, and Git.
- **Custom password hashing:** 1,500 SHA-256 rounds is better than a single hash but weaker than Argon2id/bcrypt/scrypt. Use long, unique manager passwords.
- **No CSRF token:** `SameSite=Strict` and same-origin JSON requests are the current protection. A future version could add an explicit CSRF token.
- **No account lockout:** rate limiting slows but does not permanently lock brute-force attempts.
- **Public Web App endpoint:** “Anyone” access is required for the server to reach it. The secret gate is the control; do not disable it.
- **Organizer trust:** anyone with a manager login can approve payments and change settings. Only create accounts for trusted people.
- **Sheet access:** anyone with edit access to the spreadsheet can bypass the website's rules. Keep the sheet private and limit sharing.

---

## Operations Runbook

### Before the event

- [ ] Confirm `npm run check:backend` returns **OK**.
- [ ] Set tournament name, organizer, description, rules, contact, and announcement.
- [ ] Verify entry fees and slot caps for each enabled mode.
- [ ] Set `bkash_number` and `nagad_number`, then test the payment instructions.
- [ ] Keep `registration_status = CLOSED` until everything above is verified.
- [ ] Set `registration_status = OPEN`.
- [ ] Create manager accounts for trusted organizers.
- [ ] Decide the room release time and enter it with the room ID/password ahead of match day.

### During registration

- Review pending claims at least once a day.
- Match the **amount**, **sender number**, **TrxID**, and **time** against the bKash/Nagad statement before approving.
- Reject with a clear reason the player can act on (for example, “TrxID not found in our statement”).
- Watch slot counts. Registration automatically rejects when a mode is full.
- Export a CSV periodically as a backup.
- Set `registration_status = CLOSED` when the deadline passes or all slots fill.

### Match day

- Confirm the room ID and password are correct in `ROOM_CREDENTIALS`.
- Confirm the release time is in the future and uses `+06:00`.
- Test room reveal with one approved team before announcing the time.
- Keep the dashboard open for last-minute approvals.
- Export a final CSV after the last decision.

### After the event

- Set `registration_status = CLOSED`.
- Keep the spreadsheet private; it contains personal data.
- Archive or copy the sheet for your records.
- Rotate the gateway secret if it was ever shared or displayed.
- Disable manager accounts that are no longer needed (`active_flag` not `TRUE`).

### Backups

The spreadsheet is the database. Before major changes:

1. **File → Make a copy** in Google Sheets, or
2. **File → Download → Microsoft Excel (.xlsx)**, or
3. Export a CSV from the dashboard.

A copy preserves the data but is not automatically connected to the Apps Script project.

### Rotating the gateway secret

1. Generate a new value:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. In Apps Script **Project Settings → Script Properties**, replace `INTERNAL_API_SECRET`.
3. In `.env.local` (and the hosting provider), replace `APPS_SCRIPT_INTERNAL_SECRET` with the **same** value.
4. Restart `npm run dev` or redeploy the production app.
5. Run `npm run check:backend`.
6. Old clients immediately lose access; no other data changes.

### Rotating the cookie secret

1. Generate a new random value.
2. Replace `COOKIE_SIGNING_SECRET` in `.env.local` and the hosting provider.
3. Restart/redeploy.
4. Every manager is signed out because existing signatures no longer verify.

### Viewing backend errors

- **Apps Script editor → Executions** shows each `doPost` run.
- Look for `INTERNAL_API_SECRET is missing` or `Gateway secret mismatch`.
- Unhandled errors are logged with a stack trace; the client only sees a generic message.
- Next.js server logs show `[apps-script] request failed` with the action, status, masked endpoint, and a truncated upstream reason. Secrets are not logged.

### Google quotas to keep in mind

Apps Script and Sheets have daily quotas (execution time, URL fetches, triggers, etc.). For a community tournament the volume is normally tiny, but avoid tight polling loops. The dashboard refreshes only when the organizer clicks refresh or performs an action.

---

## Troubleshooting

### “Unauthorized gateway request.”

This is the most common backend failure. The gateway secret does not match.

**Cause:** `APPS_SCRIPT_INTERNAL_SECRET` in `.env.local` differs from the Script Property `INTERNAL_API_SECRET` in the Apps Script project that owns the `/exec` URL.

**Fix:**

1. Open the correct Apps Script project (the one whose deployment URL is in `APPS_SCRIPT_URL`).
2. **Project Settings → Script Properties**.
3. Delete the existing `INTERNAL_API_SECRET` row.
4. Add it again, pasting the exact value from `.env.local` with **Ctrl+Shift+V** (plain text).
5. Click **Save script properties**.
6. Restart `npm run dev` if `.env.local` changed.
7. Run `npm run check:backend`.

Common copy/paste mistakes:

- Using the deployment ID (`AKfycb...`) instead of the secret.
- Using the full `/exec` URL.
- Including `APPS_SCRIPT_INTERNAL_SECRET=` in the value.
- Including quotes, spaces, or a trailing newline.
- Editing a different Apps Script project than the one deployed at that URL.
- Changing the value but not clicking **Save script properties**.
- Setting the property in a different deployment's project (all versions of one project share properties).

If it still fails, open **Executions → latest doPost** and read the log line. It distinguishes “missing” from “mismatch”.

### “Tournament Feed Temporarily Unavailable”

The homepage could not load `public.getConfig`. Read the message under the heading:

| Message contains | Meaning | Fix |
| --- | --- | --- |
| HTTP 404 / deployment not found | Wrong URL or archived deployment | Copy the current `/exec` URL from **Manage deployments** |
| HTTP 401/403 / denied access | Web App access is restricted | Deploy with **Execute as: Me**, **Who has access: Anyone** |
| HTTP 405 | `doPost` missing from the deployed version | Paste latest `Code.gs`, deploy a new version |
| Google sign-in page | Web App is not public | Set access to **Anyone** |
| Unauthorized gateway request | Secret mismatch | See the section above |
| Timed out after 30s | Apps Script slow or stuck | Check Executions and try again |
| Non-JSON response | Wrong URL or an HTML error page | Verify the deployment URL and access |
| Backend is not configured | Missing env vars | Fill `.env.local`, restart |

Run `npm run check:backend` for a precise, secret-free diagnosis.

### A deployment URL returns 404

A deployment that was deleted or archived returns 404. Use the deployment that still appears in **Deploy → Manage deployments**, and update `APPS_SCRIPT_URL`. Do not assume newer is better; verify which deployment is live. There can be multiple deployments in one project, and only one may still be active.

### The deployment runs old code

Symptom: an action is unknown, error messages use an old format, or a fix does not take effect.

Cause: the deployment is pinned to an old version.

Fix:

1. Paste the latest `Code.gs` into the editor and save.
2. **Deploy → Manage deployments → edit the existing deployment**.
3. Choose **New version** and deploy.
4. Run `npm run check:backend`.

### Manager login fails

| Symptom | Cause | Fix |
| --- | --- | --- |
| “Invalid manager credentials.” | No matching email or wrong password | Verify the email in `MANAGER_ACCOUNTS`; create a new account if needed |
| “Manager account is disabled.” | `active_flag` is not `TRUE` | Set it to `TRUE` |
| “Too many requests…” | 8 login attempts per IP in 10 minutes | Wait, or use another network |
| 503 “Server authentication is not configured.” | Production missing `COOKIE_SIGNING_SECRET` | Set it in the host and redeploy |
| Login succeeds, then immediately returns to login | Cookie secret changed, cookie blocked, or session cache expired | Check HTTPS, `COOKIE_SIGNING_SECRET`, and the 4-hour expiry |
| “Session expired or invalid.” | Server cache lost the token (cache eviction or restart) | Log in again |

### Registration says “currently not open”

- `registration_status` must be exactly `OPEN` (case-sensitive in the UI logic).
- Payment numbers may still be empty; the backend does not block on them, but players cannot pay. Fill `bkash_number` and `nagad_number`.
- The selected mode must be in `enabled_modes`.
- The mode must not be full.

### Room credentials stay locked

Check, in order:

1. Payment status is `APPROVED` (not merely submitted).
2. `release_time` is a valid ISO date and is in the past.
3. `room_id` and `password` are non-empty.
4. The player is using the correct Team Code and the captain's registered phone.
5. The server and player clocks are roughly correct.

### “Unknown action.”

The deployed Apps Script does not contain the action. Deploy the latest `Code.gs` as a new version of the existing deployment.

### Changes do not appear on the website

- The homepage and register page are dynamic, so a normal refresh should show sheet changes.
- If you changed `.env.local`, restart the dev server.
- In production, changing environment variables requires a redeploy.
- If you changed `Code.gs`, deploy a new version.
- Hard-refresh the browser if a stale page is cached.

### Build fails on an older Node version

Next.js 16 requires Node.js 20.9 or newer. Check:

```bash
node --version
```

Upgrade Node, delete `node_modules` and `.next`, then reinstall.

### CSV export returns 401 or JSON

- The manager session expired → log in again.
- The request must include the cookie; opening the URL in a new tab without the cookie will fail.
- If the Apps Script session expired, the Next.js cookie may still exist; the 401 triggers a fresh login.

### “Server error. Please try again…” from Apps Script

This is the generic wrapper for an unhandled exception. Open **Executions** and read the stack trace. Common causes are missing sheets (run `setupTournamentSheets`) or a renamed/reordered column.

---

## Production Deployment

### Vercel (recommended)

1. Push the repository to GitHub. Confirm `.env.local` is **not** included.
2. In Vercel, **Add New → Project** and import the repository.
3. Framework preset: **Next.js**. Build command: `npm run build`. Install command: `npm ci`.
4. Add environment variables for **Production** (and Preview if needed):
   - `APPS_SCRIPT_URL`
   - `APPS_SCRIPT_INTERNAL_SECRET`
   - `COOKIE_SIGNING_SECRET`
   - `ABLY_API_KEY` (optional; enables instant leaderboard pushes)
5. Deploy.
6. Open the deployed site and run the live checks:
   ```bash
   npm run check:backend
   ```
   (Run locally against the same values, or use the deployed pages.)
7. Confirm the homepage renders live data, `/register` works, and `/manager/login` sets a cookie over HTTPS.
8. Add a custom domain if desired.

### Any Node host

Requirements:

- Node.js 20.9+
- HTTPS termination (the production cookie is `Secure`)
- All three environment variables
- A persistent process or serverless adapter for Next.js

Commands:

```bash
npm ci
npm run build
npm start
```

Set `PORT` if the host requires it. Put a reverse proxy in front for TLS and ensure it forwards `x-forwarded-for` correctly.

### Production checklist

- [ ] `npm run lint` → no errors
- [ ] `npm run typecheck` → passes
- [ ] `npm run build` → completes
- [ ] `npm audit --omit=dev` → 0 vulnerabilities
- [ ] `npm run check:backend` → OK
- [ ] `COOKIE_SIGNING_SECRET` set (not the dev fallback)
- [ ] `APPS_SCRIPT_INTERNAL_SECRET` matches Script Properties
- [ ] Apps Script deployed as **Me** / **Anyone**
- [ ] Spreadsheet private
- [ ] `registration_status` intentionally set
- [ ] Payment numbers filled
- [ ] Room release time and credentials verified
- [ ] At least one manager account tested
- [ ] `.env.local` absent from Git and from the build output

### Important production behavior

- Without `COOKIE_SIGNING_SECRET`, manager login is disabled in production. There is no insecure fallback.
- The dev fallback (`fallback-dev-only-change-me`) is only used outside production and must never be used live.
- `APPS_SCRIPT_URL` and the secret are read at request time in server code; they are not embedded in the client bundle.
- If the host does not forward `x-forwarded-for`, rate limiting falls back to a shared `unknown` bucket.

---

## Git and GitHub

### What is ignored

`.gitignore` excludes:

- `node_modules/`, `.next/`, `out/`, `build/`, `dist/`, `.vercel/`
- `.env`, `.env.*` **except** `.env.example`
- logs, `*.tsbuildinfo`
- `.clasp.json`, `.clasprc.json`
- `*.pem`, `*.key`
- editor/OS files (` .idea/`, `.vscode/`, `.DS_Store`, `Thumbs.db`)
- archives (`*.zip`) and `*.local`

### What must be committed

- `src/`, `public/`, `apps-script/Code.gs`, `scripts/`
- `package.json`, `package-lock.json`
- `.env.example`
- `next.config.mjs`, `tailwind.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `eslint.config.mjs`
- `.gitignore`, `README.md`

### First commit and push

```bash
git status
git add .
git status
git commit -m "Production-ready tournament platform"
git branch -M main
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin main
```

If Git asks for identity:

```bash
git config user.name "Your Name"
git config user.email "you@example.com"
```

Before committing, confirm `git status` does **not** list `.env.local` or any `.env` file other than `.env.example`.

### If a secret was committed

1. Treat it as compromised and rotate it immediately (both sides for the gateway secret).
2. Remove the file from the working tree and from Git history (for example with `git filter-repo` or BFG).
3. Force-push only if you understand the impact on collaborators.
4. Rotate again after cleanup if the repository was public.

Deleting a secret in a new commit does not remove it from history.

## Verification and Testing

### Automated checks

```bash
npm run lint
npm run typecheck
npm run build
npm audit --omit=dev
npm run check:backend
```

Expected results:

- **Lint:** 0 errors. A few warnings remain in the manager dashboard (a `setState` inside an effect and legacy `<img>` usage). They are known and deferred to the UI pass.
- **Typecheck:** passes with no output.
- **Build:** completes and lists the static/dynamic routes.
- **Audit:** 0 vulnerabilities for production dependencies.
- **Backend:** `OK` plus the tournament name and registration status.

There is currently **no automated test suite**. The checks above are static/build checks plus one live backend probe. Use the manual smoke test below before each event.

For field-level English/Bengali validation, step gating, duplicate checks, refresh drafts, and accessibility, also follow the [registration validation manual test list](./docs/registration-validation-manual-tests.md).

### Manual smoke test

1. Open `/` and confirm the tournament name, announcement, modes, fees, slots, rules, and payment numbers are correct.
2. Open `/register` and confirm the form or the closed/setup message matches `registration_status`.
3. With `registration_status = OPEN` and test payment numbers:
   - Register a SOLO team with a valid phone, UID, and fake TrxID.
   - Confirm step 4 shows a Team Code and registration ID.
4. Use the Team Code + phone in status lookup; confirm `PENDING`.
5. Log in at `/manager/login`.
6. Find the team, approve the payment, and confirm the status becomes `APPROVED`.
7. Set a room ID/password and a release time in the past.
8. Return to status lookup, click retrieve, and confirm the room credentials appear.
9. Test a rejection: reject another claim with a reason, then confirm the player sees the reason.
10. Change a config field in the dashboard, refresh `/`, and confirm it appears.
11. Export a CSV and confirm the downloaded rows match the filters.
12. Log out and confirm `/manager` redirects to login on refresh.
13. Confirm `/api/manager/overview` without a cookie returns 401.
14. Confirm the browser network tab never shows a request to `script.google.com` and never shows the shared secret.

### Security spot checks

```bash
# Manager API without a session
curl -i http://localhost:3000/api/manager/overview

# Public config
curl -i http://localhost:3000/api/public/config

# Security headers
curl -I http://localhost:3000/
```

Look for:

- `401` on the manager route.
- `200` and JSON on the public config route.
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and the rest of the header set.
- No `X-Powered-By`.

### When to re-run `check:backend`

- After changing `.env.local`
- After changing the Apps Script secret
- After deploying a new Apps Script version
- After changing the deployment URL
- Before announcing registration
- After any hosting environment change

---

## Known Limitations and Future Work

### Current limitations

1. **No automated tests.** Validation and flows are verified manually.
2. **Google Sheets scale limits.** Apps Script quotas and Sheets throughput make this account store appropriate only for expected community-scale traffic.
3. **No email verification.** Email/password accounts are unverified; Google sign-in checks Google's verified email claim.
4. **No role enforcement.** Every active manager can do everything.
5. **No email/SMS notifications.** Players must check the site for approval.
6. **No refunds or partial payments.** A rejected claim is simply marked rejected.
7. **One room record.** The schema supports one room ID/password and one release time, not multiple matches or rounds.
8. **No automated bracket seeding or match scheduling engine.** Brackets and scheduling require manual organizer workflows; leaderboard matches and live standings are already supported.
9. **No pagination.** The dashboard loads all teams in one response; fine for community-scale events, not for thousands of teams.
10. **No explicit CSRF token.** `SameSite=Strict` and same-origin JSON are the current mitigation.
11. **CSP allows inline scripts/styles.** Required by the current Next.js setup; nonce-based CSP would be tighter.
12. **UI warnings remain.** The manager dashboard has a few React lint warnings and uses `<img>` rather than `next/image`. These are part of the deferred UI pass.
13. **Apps Script quotas.** Very high traffic or long executions can hit Google quotas.
14. **Client clock dependence.** The countdown uses the browser clock.
15. **No offline mode or PWA support.**
16. **Partial localization.** Public player-facing labels support English and Bengali; the manager interface remains English. `announcement_bn`, `rules_text_bn`, and `payment_instructions_bn` are optional and must be filled by the organizer. The stylized BOOYAH hero/footer artwork and brand headings intentionally remain English. Custom text without a Bengali value falls back to its configured source value.

### Suggested next steps

- Add a test suite for validation, API mapping, and critical flows.
- Add an email-verification and verified registration-claim flow.
- Add CSRF tokens and a stricter CSP.
- Add per-match room records if the event grows beyond one lobby.
- Add notification integrations (email, Discord webhook, WhatsApp).
- Add pagination and server-side filtering for large events.
- Add a bracket/results module if the platform expands.

---

## Player account backend

The player account UI now uses authenticated Next.js API routes and the bound Apps Script/Sheets backend. See the setup, OAuth and mail permissions, account sheet schema, current data limitations, and verification steps in [Player Accounts](./docs/player-accounts.md).

## AI and Chatbot Quick Context

This section is written for an AI assistant that needs to understand the project quickly and answer questions without reading the whole file. It is factual context, not a set of user instructions.

### One-sentence summary

A Next.js 16 tournament website for a Free Fire community event, backed by a Google Apps Script JSON API and a private Google Spreadsheet, with player registration/payment claims and an organizer control room.

### The five things that matter

1. **Sheets is the database.** Tournament data, manager accounts, and player account tabs live in the private bound spreadsheet.
2. **Next.js is the only client of Apps Script.** The browser calls `/api/*`; the server adds the shared secret. Never suggest calling Apps Script from the browser.
3. **Separate secrets.** `APPS_SCRIPT_INTERNAL_SECRET` (Next ↔ Apps Script) and `COOKIE_SIGNING_SECRET` (signed manager/player cookies). The deployment ID is public and is not a secret.
4. **Two gates for room credentials.** Payment must be `APPROVED` and the current time must be at or after `ROOM_CREDENTIALS.release_time`.
5. **Team Code is shown after registration and kept for organizers.** The SHA-256 hash verifies status lookup; the raw code is stored in the private sheet/control room. Status lookup still needs the Team Code plus the registered captain phone.

### Canonical flows

- **Register:** `POST /api/public/register` → `public.register` → validate → append registration + payment → return IDs and Team Code.
- **Approve:** manager dashboard → `POST /api/manager/decision` → `manager.decidePayment` → update payment and registration → log.
- **Status:** `POST /api/public/status` → `public.lookupStatus` → match hash + phone → return payment and room state.
- **Room:** `POST /api/public/room` → `public.getRoom` → require approved + released + populated → return credentials.
- **Config:** manager dashboard → `POST /api/manager/config` → `manager.updateConfig` → write 25 allowed keys → log.

### Invariants and rules

- Modes: `SOLO` (1 player), `DUO` (2), `SQUAD` (4 + optional 1 sub).
- UIDs: 8–12 digits, unique within a roster; sub UID must differ from starters.
- Phones: Bangladesh `01[3-9]XXXXXXXX`, normalized to local form.
- TrxID: 6–20 alphanumeric, globally unique, uppercased.
- Amount must equal the configured fee for the mode.
- Slot counts exclude `REJECTED`; pending and approved consume slots.
- One active registration per phone per mode; rejected frees the phone.
- Registration is accepted only when `registration_status = OPEN`.
- Managers need an active account (`active_flag = TRUE`) and a 4-hour session.
- Any active manager can perform any manager action; roles are informational.
- The spreadsheet must stay private.
- Never disable the gateway secret check to “fix” authentication.
- Never add an unauthenticated endpoint that sets or reveals the secret.
- Never print secret values in logs, chat, or screenshots.

### Diagnostic decision tree

```text
Backend failing?
├─ "Unauthorized gateway request."
│  → Compare APPS_SCRIPT_INTERNAL_SECRET with Script Property INTERNAL_API_SECRET
│    on the project that owns the /exec URL. Save the property, restart/redeploy.
├─ HTTP 404
│  → APPS_SCRIPT_URL is wrong: Script ID, /dev URL, archived/deleted deployment,
│    or missing /exec. Copy the current URL from Manage deployments.
├─ HTTP 401/403 or Google sign-in page
│  → Redeploy Web App: Execute as Me, Who has access Anyone.
├─ HTTP 405
│  → Deployed version lacks doPost. Deploy latest Code.gs as a new version.
├─ Non-JSON response
│  → Wrong URL or Google error page. Verify deployment and access.
├─ Timeout
│  → Check Apps Script Executions and quotas.
├─ "Unknown action."
│  → Deployed Code.gs is older than the Next.js code. Deploy latest.
└─ Manager login loops
   → COOKIE_SIGNING_SECRET missing in production, cookie blocked, or session expired.
```

### What not to say

- Do not claim payments are processed automatically. They are manually reviewed.
- Do not claim the site stores raw manager passwords or exposes Team Codes publicly. Raw Team Codes are kept only in the private organizer sheet/control room; the hash is used for lookup verification.
- Do not claim the spreadsheet can be public. It must stay private.
- Do not claim there is an automated test suite. There is not.
- Do not claim the manager dashboard has role-based permissions. It does not.
- Do not claim the Apps Script URL is secret. The secret is the authentication value.

### Where to change things

| Change | File / place |
| --- | --- |
| Page layout or copy | `src/app/page.tsx`, components |
| Registration rules | `src/lib/validation.ts` and `apps-script/Code.gs` (keep in sync) |
| API action or response | `apps-script/Code.gs` + matching Next.js route |
| Backend URL/error handling | `src/lib/appsScript.ts` |
| New config key | `apps-script/Code.gs` (`handleManagerUpdateConfig_`), config sheet, manager form |
| New sheet column | `HEADERS`, read/write handlers, manager overview, README |
| Security headers | `next.config.mjs` |
| Environment template | `.env.example` (never real values) |

---

## Glossary

| Term | Meaning |
| --- | --- |
| **Apps Script** | Google's JavaScript platform for automating Google Workspace; hosts the backend |
| **Bound script** | An Apps Script project attached to a specific spreadsheet; `getActiveSpreadsheet()` works |
| **Deployment ID** | The `AKfycb...` identifier in a Web App `/exec` URL; public |
| **Script ID** | The `1...` identifier of the Apps Script project; not a deployment |
| **Script Properties** | Server-side key/value settings for Apps Script; stores `INTERNAL_API_SECRET` |
| **CacheService** | Apps Script's temporary cache; stores manager sessions and rate-limit counters |
| **`/exec` URL** | The deployed Web App endpoint used by the server |
| **`/dev` URL** | An editor-only URL that fails for server calls; never use it |
| **Gateway secret** | The shared value authenticating Next.js to Apps Script |
| **Cookie signing secret** | HMAC key protecting the manager session cookie |
| **Team Code** | Private player credential (`FF-XXXX-XXXX`); hash used for verification and raw value retained in the private organizer sheet |
| **IGN** | In-game name |
| **UID** | Free Fire player ID, 8–12 digits |
| **TrxID** | bKash/Nagad transaction identifier |
| **BST** | Bangladesh Standard Time, UTC+6 |
| **ISO 8601** | Date/time format such as `2026-12-20T20:00:00+06:00` |
| **Force-dynamic** | Next.js rendering mode that fetches fresh data on every request |
| **HMAC** | Keyed hash used to sign the session cookie |
| **Constant-time comparison** | Comparison that avoids leaking how much of a secret matched |
| **CSP** | Content Security Policy; restricts what the browser may load |
| **HSTS** | Header forcing HTTPS for future requests |
| **Rate limit** | Maximum attempts allowed per IP per time window |
| **Script lock** | Apps Script mutex preventing concurrent writes during registration/decisions |
| **Fail-closed** | Deny access when configuration is missing, rather than allowing it |

---

## Appendix A: Exact Sheet Headers

Copy these exactly if you recreate a sheet. Column order matters.

```text
TOURNAMENT_CONFIG
key | value | updated_time | updated_by

TEAM_REGISTRATIONS
registration_id | team_code_hash | mode | team_name | leader_name | leader_phone |
players_json | sub_name | sub_uid | status | created_time | updated_time | team_code | account_user_id

PAYMENT_RECORDS
payment_id | registration_id | method | sender_phone | transaction_id | amount |
status | submitted_time | reviewed_time | manager | rejection_reason

ROOM_CREDENTIALS
room_id | password | release_time | update_time | updater

Rulebook_Settings
copy | key | valueJson | updatedAt | updatedBy

Rulebook_Sections
copy | id | order | visible | titleEn | titleBn | updatedAt | updatedBy

Rulebook_Blocks
copy | id | sectionId | order | type | dataJson | updatedAt | updatedBy

Rulebook_Meta
version | lastPublishedAt | publishedBy

Rulebook_History
version | publishedAt | publishedBy | snapshotJson

MANAGER_ACCOUNTS
manager_id | email | password_hash | salt | role | active_flag | created_time

MANAGER_LOGS
log_id | manager | action | target | details | timestamp

ACCOUNT_USERS
user_id | email | full_name | phone | ign | uid | verified | google_linked |
password_hash | password_salt | created_at | updated_at | deleted_at

ACCOUNT_TEAMS
team_id | user_id | team_json | created_at | updated_at | deleted_at

ACCOUNT_SESSIONS
session_hash | session_id | user_id | device | location | created_at |
last_active_at | expires_at | revoked_at | provider

ACCOUNT_HISTORY
event_id | user_id | title | detail | created_at

ACCOUNT_RESETS
token_hash | user_id | expires_at | used_at | created_at
```

---

## Appendix B: Exact Configuration Keys

```text
tournament_name
organizer_name
description
registration_status
tournament_start_iso
enabled_modes
entry_fee_solo
entry_fee_duo
entry_fee_squad
max_slots_solo
max_slots_duo
max_slots_squad
prize_pool
bkash_number
nagad_number
payment_instructions
payment_instructions_bn
rules_text
rules_text_bn
contact_info
announcement
announcement_bn
news_posts
hero_banner_url
event_logo_url
```

Any key not in this list is ignored by `manager.updateConfig`.

---

## Appendix C: HTTP and Error Codes

### Browser-facing (Next.js)

| Status | Used by | Meaning |
| --- | --- | --- |
| 200 | All successful routes | Success |
| 400 | Register, status, room, manager mutations | Invalid input, malformed JSON, or upstream rejection |
| 401 | Manager routes and login | Missing/invalid cookie or bad credentials |
| 403 | Public room | Unapproved, unreleased, or wrong team |
| 404 | Public status | No matching team or lookup failure |
| 502 | Public config | Upstream backend failure |
| 503 | Public config, manager login | Backend/auth not configured |

### Apps Script (`ok: false` reasons)

Representative user-facing errors:

```text
Invalid request body.
Unauthorized gateway request.
Unknown action.
GET method not permitted. Use authenticated POST gateway.
Registration is currently closed.
Selected tournament mode is not enabled.
Valid leader name and Bangladesh phone number are required.
Team name is required for Duo and Squad.
<MODE> requires exactly N player(s).
All required players must have a valid IGN and Free Fire UID (8-12 digits).
Duplicate Free Fire UIDs within the same roster are not allowed.
If adding a substitute, both substitute name and UID are required.
Substitute UID cannot match a main roster UID.
Only bKash or Nagad payments are accepted.
Valid sender phone and Transaction ID are required.
Submitted amount does not match the entry fee of N BDT.
<MODE> slots are full.
This phone number already has an active registration in <MODE>.
This Transaction ID has already been submitted.
Too many requests. Please wait a few minutes and try again.
No matching registration found for the provided Team Code and phone number.
Room credentials are restricted to APPROVED teams only.
Room credentials have not been released yet.
Organizers have not posted the room ID and password yet. Check back shortly.
Invalid manager credentials.
Manager account is disabled.
Authentication required.
Session expired or invalid. Please log in again.
Session expired.
Decision must be APPROVED or REJECTED.
A rejection reason is required.
Payment record not found.
Valid ISO release timestamp is required.
Image URLs must use HTTPS or a local /images/ path.
Server error. Please try again or contact the organizer.
```

---

## Documentation Maintenance

Update this README whenever any of these change:

- A sheet name, column, or column order
- A configuration key or default
- An Apps Script action, payload, or response
- A Next.js API route or status code
- Environment variables or deployment steps
- Security behavior (auth, hashing, cookies, headers)
- The registration workflow, validation rules, or UI steps
- Known limitations or the production checklist

### Documentation invariants

- Never put real secrets, deployment IDs tied to a private environment, passwords, phone numbers, or transaction IDs in this file.
- Use placeholders such as `<DEPLOYMENT_ID>` and `<SHARED_SECRET>`.
- Keep all field names in `code font` and match the code exactly.
- Keep the AI/chatbot section short and factual; link to detailed sections instead of duplicating every detail.
- When code and documentation disagree, the code is the source of truth; fix the documentation immediately.

---

**End of README.** This document is the operating manual for the project. If you are an AI assistant answering questions about the site, use the facts above and do not invent features, credentials, or integrations that are not documented here.

© 2027 Baliadangi Booyah Community - BBC
