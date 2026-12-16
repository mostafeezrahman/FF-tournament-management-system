# Player Accounts

The player account UI uses a server-backed account API. The browser only calls `/api/account`; Next.js keeps the Apps Script gateway secret and account session token server-side. Google Apps Script stores account records in the bound private spreadsheet.

## Features

- Email/password sign-up and sign-in; passwords are salted and hashed with Node.js `scrypt` before they reach Apps Script.
- Google sign-in using an OAuth 2.0 web client. The callback validates Google's ID-token signature, audience, issuer, expiry, email verification, nonce, and PKCE state before linking an account.
- HttpOnly, SameSite=Lax, signed account cookies; Lax allows the session cookie on the first-page request after returning from Google OAuth. The underlying random session token is stored as a SHA-256 hash in Sheets and expires after 14 days.
- Profile and team CRUD scoped to the authenticated user; the profile shows payment approval status and rejection reasons, and lets Google-only accounts set a password or change an existing password after confirming the current one; saving a My Team roster updates matching owned tournament registrations by player UID and synchronizes linked leaderboard entries, while roster kill totals remain manager-sourced; My Tournaments includes the Team Code and phone credential lookup; device-session listing and revocation; one-time email reset; account deletion anonymizes the account and keeps tournament records.
- The leaderboard page, JSON feed, and realtime subscription token require an active account session.
- New tournament registrations require an active signed-in player account and are associated with that account. Existing registrations are not automatically linked.

## Required configuration

Copy the variables from `.env.example` to `.env.local` for development and set the same values in the production host:

| Variable | Required for |
| --- | --- |
| `APPS_SCRIPT_URL` | All account operations; use the live `/exec` deployment URL |
| `APPS_SCRIPT_INTERNAL_SECRET` | All account operations; must match Apps Script `INTERNAL_API_SECRET` |
| `COOKIE_SIGNING_SECRET` | Account and manager cookies; use a long random value and never reuse the Apps Script secret |
| `ACCOUNT_APP_URL` | Password-reset links; canonical HTTPS origin with no path or trailing slash |
| `GOOGLE_OAUTH_CLIENT_ID` | Google sign-in |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Google sign-in |
| `GOOGLE_OAUTH_REDIRECT_URI` | Google sign-in; exact registered URI, normally `https://your-domain.example/api/account/google` |

Create a **Web application** OAuth client in Google Cloud Console. Add the exact value of `GOOGLE_OAUTH_REDIRECT_URI` as an authorized redirect URI. Keep the client secret server-only. Configure the OAuth consent screen and permitted test/production users as appropriate.

For password-reset delivery, the bound Apps Script must be authorized to send mail with `MailApp`. Run `setupAccountSheets()` and `authorizeAccountMail()` from the Apps Script editor, approve the requested permissions, then deploy a new version of the existing Web App. The reset email link is one-use and expires after 30 minutes. `ACCOUNT_APP_URL` must point at the public site, or the handler rejects the link.

Google sign-in is unavailable until all three Google OAuth variables are configured. Email/password accounts remain usable without Google OAuth. Password-reset email requires the Apps Script mail permission.

## Spreadsheet setup

`setupAccountSheets()` creates or validates these tabs without changing tournament data:

| Tab | Stored data |
| --- | --- |
| `ACCOUNT_USERS` | Email, profile fields, Google-link state, scrypt hash and salt, deletion timestamp |
| `ACCOUNT_TEAMS` | User-owned team records |
| `ACCOUNT_SESSIONS` | Hashed session tokens, device metadata, expiry and revocation |
| `ACCOUNT_HISTORY` | Account-level activity events |
| `ACCOUNT_RESETS` | Hashed, expiring, single-use password-reset tokens |

`TEAM_REGISTRATIONS` gains an `account_user_id` column. A registration is attached only when submitted with a valid signed-in account cookie. Previous registrations remain unlinked for account views; team-name synchronization can match an unowned legacy registration only when the profile leader UID and every registered player UID match the saved team roster, never by phone number.

## Run and verify

```powershell
npm run typecheck
npm run lint
npm run build
npm run check:backend
```

Visit `/signup`, `/signin`, `/profile`, `/team`, `/tournaments`, and `/settings`. Sign-in and sign-up return to `/` by default (protected-page destinations are otherwise preserved). Password-reset links open `/reset-password?token=...`. `check:backend` verifies the tournament gateway and checks whether the deployed script recognizes the account-session action; it does not exercise a live account login or send email.

## Data/security limitations

- Email/password accounts are not email-verified. `verified` is true only after Google confirms the email address. Do not treat an unverified email as proof of ownership.
- Existing tournament registrations cannot be linked retroactively without a separate, verified claim process.
- Tournament registrations do not have a slot number. The account view shows current payment state, calculates points from published leaderboard results, and displays the next upcoming visible match event from the tournament timeline when one is scheduled.
- Google Sheets and Apps Script have execution/quotas and are suitable only for the expected community-scale traffic. Monitor Apps Script executions and protect spreadsheet sharing.
- Account deletion clears profile, credentials, teams, activity, and sessions, but preserves tournament registration/payment/result records for audit and event integrity.
