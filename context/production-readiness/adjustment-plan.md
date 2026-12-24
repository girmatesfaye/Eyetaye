# Production Readiness Adjustment Plan

Ordered plan to resolve code defects, security gaps, and incomplete integrations before launching eyeta (formerly KlipET) to live brands and creators.

---

## Phase 1: Critical Settlement & Code Quality Blockers

### 1.1 Retire the Ethiopia audience-share payout threshold

- **Status:** Completed. Campaign configuration, creator/admin UI, public report metadata, and the settlement gate no longer use a minimum Ethiopia audience percentage.
- **Migration:** `20261209203000_remove_campaign_min_et_share_requirement` drops only `Campaign.minEtSharePct`. Historical `Submission.etSharePct` metrics remain stored for analytics only and do not affect payouts.

### 1.2 Fix ESLint Errors (`npm run lint`)

- **Status:** Completed (`0 errors`, `12 warnings`).
- Resolved all `react-hooks/set-state-in-effect` errors, including `app/verify-email/page.tsx`, `components/campaigns/campaign-card.tsx`, `components/campaigns/clip-submission-dialog.tsx`, and `components/brand/brand-campaign-form.tsx`.

---

## Phase 2: Security & Rate-Limiting Hardening

### 2.1 Enforce Admin 2FA on Test Job Route (or Remove)

- **Status:** Completed. `app/api/admin/jobs/test/route.ts` has been removed.

### 2.2 Add Rate Limiting to Sensitive Creator Mutations

- **Status:** Completed. Added DB-backed `isRateLimited(...)` to `POST /api/campaigns/[id]/submissions` (10 / 15 min) and `POST /api/submissions/[id]/appeal` (5 / 15 min). (Manual `POST /api/wallet/withdraw` was removed during the manual-transaction refactor; apply rate limiting when automated payouts are implemented.)

### 2.3 Email Verification Flow & Enforcement

- **Status:** Completed. Resend mail adapter exists in `lib/email/mailer.ts`, verification tokens are created and sent on creator and brand registration, resend endpoint is rate-limited, and `isEmailVerificationEnforced()` gates brand submit, brand checkout, creator clip submissions, and creator appeals.

### 2.4 Cron Auth & Session Ban Revocation

- **Status:** Completed. `lib/cron/auth.ts` fails closed (`500`) when `CRON_SECRET` is missing, and `getSession()` in `lib/auth/server.ts` performs a request-cached DB lookup rejecting missing or banned users immediately.

---

## Phase 3: Finish Remaining UI & Worker Features

### 3.1 Replace Placeholder Pages

- **Status:** Completed. `app/admin/page.tsx` renders the live operational dashboard, and `app/(creator)/support/page.tsx` renders creator guidelines, settlement rules, OAuth help, and Telegram support links.

### 3.2 Implement `oauth-token-refresh` Worker Job

- **Status:** Completed. `worker/jobs/oauth-refresh.ts` is wired into `worker/index.ts` on a 6-hour cron sweep.

### 3.3 Automated Creator Payouts

- **Status:** Open (main launch blocker). Manual Telebirr withdrawals were intentionally removed. Implement `CreatorPayoutMethod` + automated payout provider integration (Jami/Chapa/Telebirr) before launch.

---

## Phase 4: Configuration, Docs & Live Verification

### 4.1 Production Environment & Hygiene

- **Status:** In progress. `.env.example` has been scrubbed of real-looking secrets/values and updated with placeholder values (including `CRON_SECRET`).
- **Remaining:** Delete local gitignored `.admin-totp-setup.txt` after confirming admin authenticator enrollment.

### 4.2 Sync Documentation & CI

- **Status:** Completed. Updated `context/production-readiness/left-features.md`, `context/production-readiness/adjustment-plan.md`, and `context/progress-tracker.md`. Added `.github/workflows/ci.yml` running lint, typecheck, unit tests, and build.

### 4.3 Final Pre-Launch Verification Checklist

- [x] `npm test` passes (58/58)
- [x] `npx tsc --noEmit` passes
- [x] `npm run lint` passes with 0 errors
- [x] `npm run build` passes (confirmed in latest audit)
- [ ] `npx prisma migrate status` is up to date on production DB
- [ ] Automated creator payout flow implemented and verified
- [ ] `.admin-totp-setup.txt` deleted after enrollment
- [ ] Live OAuth link + clip submission + settlement verified for TikTok, Instagram, and YouTube
- [ ] Live Telegram bot `/start`, `/campaigns`, `/earnings`, `/stop`, and broadcast verified
- [ ] Live JamiDev payment and Resend email delivery verified
