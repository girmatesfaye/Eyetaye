# Production Readiness Adjustment Plan

Ordered plan to resolve code defects, security gaps, and incomplete integrations before launching KlipET to live brands and creators.

---

## Phase 1: Critical Settlement & Code Quality Blockers

### 1.1 Fix `minEtSharePct` Settlement Trap
- **Problem:** `lib/ledger/settlement.ts` (line 83) evaluates `(submission.etSharePct ?? 0) >= campaign.minEtSharePct`. Because `tiktok.ts`, `instagram.ts`, and `youtube.ts` all return `etSharePct: null`, any campaign with `minEtSharePct > 0` settles every approved clip at `0 ETB`.
- **Action:**
  1. Decide immediate v1 behavior:
     - **Option A (Quickest safe launch):** Enforce `minEtSharePct = 0` in campaign creation/validation (both admin and brand forms/APIs) until geo-analytics are implemented, or skip the `minEtSharePct` check when `etSharePct === null`.
     - **Option B (Full parity):** Implement Ethiopia country-share queries in `lib/social/youtube.ts` and `lib/social/instagram.ts`, and handle `etSharePct === null` explicitly for TikTok.
  2. Add unit tests in `tests/settlement.test.ts` covering `etSharePct: null` behavior.

### 1.2 Fix ESLint Errors (`npm run lint`)
- **Problem:** `npm run lint` currently fails with 4 errors and 2 warnings.
- **Action:**
  1. Refactor `useEffect` state resets/fetches (`react-hooks/set-state-in-effect`) in:
     - `components/admin/appeals-queue.tsx` (line 171) — also remove unused `FormEvent` import (line 3).
     - `components/admin/moderation-queue.tsx` (line 300).
     - `components/campaigns/clip-submission-dialog.tsx` (line 87).
     - `components/creator/creator-appeals-view.tsx` (line 153).
  2. Replace `window.location.assign()` with `useRouter().push()` (or external redirect handling) in `components/profile/profile-settings.tsx` (line 132).
  3. Re-run `npm run lint` and confirm 0 errors.

---

## Phase 2: Security & Rate-Limiting Hardening

### 2.1 Enforce Admin 2FA on Test Job Route (or Remove)
- **Problem:** `app/api/admin/jobs/test/route.ts` (line 8) checks `session.role !== "ADMIN"` instead of `requireAdminApi()`, bypassing `twoFactorVerified`.
- **Action:** Replace the manual check with `requireAdminApi()` from `lib/admin/http.ts`, or remove this test endpoint for production.

### 2.2 Add Rate Limiting to Withdrawal Requests
- **Problem:** `app/api/wallet/withdraw/route.ts` has no `isRateLimited(...)` check, violating `context/code-standards.md`.
- **Action:** Add `await isRateLimited(\`withdraw:${session.userId}\`, ...)` at the start of `POST /api/wallet/withdraw` (after auth check) and return `429` on excess requests.

### 2.3 Email Verification Flow & Enforcement
- **Problem:** No email transport exists in production, and `app/api/auth/register/brand/route.ts` does not create an `EmailVerificationToken`.
- **Action:**
  1. Create a small mail adapter in `lib/email/` (e.g., Resend or SMTP via env vars).
  2. Generate and email verification tokens in both `/api/auth/register` and `/api/auth/register/brand`.
  3. Add a resend-verification endpoint (rate-limited) and gate sensitive actions (e.g., brand campaign submission, creator withdrawal) on `emailVerifiedAt !== null` if required by policy.

---

## Phase 3: Finish Remaining UI & Worker Features

### 3.1 Replace Placeholder Pages
- **Action:**
  1. Build `app/admin/page.tsx` with live counts from PostgreSQL (campaigns awaiting review, pending submissions, open appeals, pending withdrawals, live campaigns).
  2. Build `app/(creator)/support/page.tsx` with creator guidelines, Telebirr payout FAQ, OAuth troubleshooting, and official support contact.

### 3.2 Implement `oauth-token-refresh` Worker Job
- **Action:**
  1. Replace the stub in `worker/index.ts` (lines 66–76) with a real call to `socialStatsClients[account.platform].refreshAccessToken(account)`.
  2. Add a scheduled cron sweep (e.g., every 6 hours) to enqueue refresh jobs for active `SocialAccount` rows whose `tokenExpiresAt` is within 24 hours and `refreshTokenEnc` is present.

---

## Phase 4: Configuration, Docs & Live Verification

### 4.1 Production Environment & Bank Details
- **Action:**
  1. Update `.env.example` to document `KLIPET_BANK_NAME`, `KLIPET_BANK_ACCOUNT_NAME`, `KLIPET_BANK_ACCOUNT_NUMBER`, `KLIPET_BANK_BRANCH`, `KLIPET_BANK_INSTRUCTIONS`, `ADMIN_TELEGRAM_CHAT_ID`, and email provider keys.
  2. Ensure production `.env` sets real bank details so `lib/brand/bank-instructions.ts` never displays the placeholder account number.

### 4.2 Sync Documentation
- **Action:**
  1. Clean up stale status notes in `context/progress-tracker.md` (e.g., line 18) and `context/feature-specs/02-i18n-and-app-shell.md` (lines 29–33) that still mention disabled logout / missing brand shell.

### 4.3 Final Pre-Launch Verification Checklist
- [ ] `npm test` passes
- [ ] `npx tsc --noEmit` passes
- [ ] `npm run lint` passes with 0 errors
- [ ] `npm run build` passes
- [ ] `npx prisma migrate status` is up to date on production DB
- [ ] Live OAuth link + clip submission + settlement verified for TikTok, Instagram, and YouTube
- [ ] Live Telegram bot `/start`, `/campaigns`, `/earnings`, `/stop`, and broadcast verified

