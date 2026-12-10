# Remaining & Incomplete Features

This document tracks functionality that is still stubbed, using placeholders, or missing production integrations based on the codebase audit against `context/` and `context/feature-specs/`.

## 1. Placeholder Pages

- **Admin Overview (`/admin`)**
  - File: `app/admin/page.tsx`
  - Current state: Renders `<SectionPlaceholder page="admin" />` instead of an operational dashboard.
  - Needed: Real overview metrics (pending campaign reviews, pending clip moderations, open appeals, pending Telebirr withdrawals, live campaigns, and quick links to queues).

- **Creator Support (`/support`)**
  - File: `app/(creator)/support/page.tsx`
  - Current state: Renders `<SectionPlaceholder page="support" />`.
  - Needed: Creator FAQ, Telebirr payout SLA/rules, OAuth linking help, and support contact channel (e.g., Telegram support handle/link).

## 2. Background Worker Stubs

- **OAuth Token Refresh Job (`oauth-token-refresh`)**
  - File: `worker/index.ts` (lines 66–76)
  - Current state: Logs `"[pg-boss] OAuth token refresh stub"` without refreshing tokens, and has no cron schedule.
  - Note: `worker/jobs/settlement.ts` (`ensureFreshSocialAccount`) already refreshes expiring tokens just-in-time before settlement, so settlement works, but proactive background refresh is not implemented.
  - Needed: Implement the `oauth-token-refresh` handler using `socialStatsClients[account.platform].refreshAccessToken(account)` and optionally schedule a periodic sweep for tokens expiring within 24 hours.

## 3. Production Email Verification Delivery

- **Email Sending Adapter**
  - Files: `app/api/auth/register/route.ts`, `app/api/auth/register/brand/route.ts`, `lib/auth/email-verification.ts`
  - Current state:
    - Creator registration (`POST /api/auth/register`) creates an `EmailVerificationToken` and returns `verificationUrl` only when `NODE_ENV === "development"`. No email is sent in production.
    - Brand registration (`POST /api/auth/register/brand`) does not create an `EmailVerificationToken` at all.
    - Neither login nor protected mutations enforce `emailVerifiedAt`.
  - Needed: Integrate a real transactional email provider (SMTP / Resend / Postmark), generate and send verification tokens on both creator and brand registration, and enforce verification policy before sensitive actions.

## 4. Historical Audience-Share Metrics

- Provider `etSharePct` metrics remain optional submission metadata; unsupported or unavailable provider geography is stored as `null`.
- Viewer geography is not a campaign requirement and does not affect settlement. Payouts use verified view counts, minimum views, and existing campaign caps/budget rules.

## 5. Live External Credentials & End-to-End Verification

- **OAuth & Telegram Production Setup**
  - File: `.env.example`
  - Current state: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `META_APP_ID`, `META_APP_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` are blank.
  - Needed: Provision production/sandbox app credentials, configure OAuth redirect URIs, register the Telegram webhook with `TELEGRAM_WEBHOOK_SECRET`, and run end-to-end tests with real linked accounts.
