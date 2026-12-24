# Remaining & Incomplete Features

This document tracks functionality that is still intentionally deferred, awaiting external provider integration, or requiring production setup before launch.

## 1. Automated Creator Payouts (`/wallet`)

- **Current state:** Implemented in code: `CreatorPayoutMethod` (Telebirr, M-PESA, Bank), `WithdrawalRequest`, `PAYOUT_DEBIT` / `PAYOUT_REVERSAL` ledger entries, row-locked `POST /api/wallet/withdraw`, `GET/POST/PATCH/DELETE /api/wallet/payout-methods`, HMAC-verified `POST /api/webhooks/payouts`, pluggable `lib/payments/payouts.ts` dispatcher (Jami / Chapa / Telebirr Direct), and updated `/wallet` UI (`PayoutMethodsCard`, `WithdrawDialog`, balance cards, and withdrawal/ledger history).
- **Remaining before launch:** Apply migration `20261222160500_add_creator_payout_methods_and_withdrawals` to the target PostgreSQL database, configure live payout provider credentials (`JAMI_PAYOUT_URL`, `CHAPA_SECRET_KEY`, or `TELEBIRR_PAYOUT_URL` + `TELEBIRR_API_KEY` and `PAYOUT_WEBHOOK_SECRET`), and run one live end-to-end withdrawal test.

## 2. Live External Credentials & End-to-End Verification

- **OAuth, Telegram, JamiDev, and Resend Production Setup**
  - File: `.env.example`
  - Needed: Provision production/sandbox credentials for TikTok, Meta/Instagram, Google OAuth, Telegram webhook (`TELEGRAM_WEBHOOK_SECRET`), JamiDev (`JAMI_TOKEN`, `JAMI_WEBHOOK_SECRET`), and Resend (`RESEND_API_KEY`, `EMAIL_FROM`), then run one full end-to-end verification pass with live accounts.

## 3. Operational Hygiene

- **Admin TOTP Setup File:** Delete local gitignored `.admin-totp-setup.txt` after confirming the admin authenticator app is enrolled.
- **Brand Naming Consistency:** Code, cookies (`eyeta_session`, `eyeta_ref`), and scripts have been cleaned to `eyeta`; remaining `KlipET` mentions are only in historical docs under `context/`.

## 4. Historical Audience-Share Metrics

- Provider `etSharePct` metrics remain optional submission metadata; unsupported or unavailable provider geography is stored as `null`.
- Viewer geography is not a campaign requirement and does not affect settlement. Payouts use verified view counts, minimum views, and existing campaign caps/budget rules.

## Recently Resolved (No Longer Open)

- **Admin Overview (`/admin`):** Implemented live operational dashboard in `app/admin/page.tsx`.
- **Creator Support (`/support`):** Implemented FAQ, settlement rules, OAuth help, and Telegram links in `app/(creator)/support/page.tsx`.
- **OAuth Token Refresh Worker:** Implemented `worker/jobs/oauth-refresh.ts` and scheduled the 6-hour sweep in `worker/index.ts`.
- **Email Verification Delivery:** Implemented Resend adapter in `lib/email/mailer.ts`, token generation/dispatch for creator & brand registration, resend endpoint, and `isEmailVerificationEnforced()` gating across brand submit, brand checkout, creator clip submission, and creator appeals.
- **Security & Quality Hardening:**
  - `lib/cron/auth.ts` now fails closed (`500`) when `CRON_SECRET` is missing.
  - `lib/auth/server.ts` (`getSession()`) now performs a request-cached DB lookup to reject missing or banned users immediately and return current DB role.
  - Added DB-backed rate limits to `POST /api/campaigns/[id]/submissions` (10 / 15 min) and `POST /api/submissions/[id]/appeal` (5 / 15 min).
  - Resolved all 4 ESLint `react-hooks/set-state-in-effect` errors.
  - Added `.github/workflows/ci.yml` running lint, typecheck, unit tests, and build on push/PR to `main`.
  - Scrubbed `.env.example` to contain only safe placeholder values (no real tokens, passwords, or chat IDs).
  - Removed the obsolete `app/api/admin/jobs/test/route.ts` endpoint (confirmed absent).
  - Updated `context/production-readiness/adjustment-plan.md`.
