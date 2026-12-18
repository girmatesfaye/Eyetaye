# Feature 23: Brand Partner Pass & Community ("Just for Love") Campaigns

## Overview

Allows admins to grant specific brands repeatable free-campaign credits (**Community Partner Pass** — via direct admin grant or redeemable single/multi-use Partner Pass codes with optional expiry and brand-lock), and enables unlocked brands to run **unfunded (`UNFUNDED`)** campaigns where creators submit UGC **"Just for Love"** (no cash payout, optional non-monetary perks, verified views/portfolio/leaderboard credit).

## Schema (`prisma/schema.prisma`)

- **`CampaignFundingMode` enum:** `PREPAID` (default) | `UNFUNDED`.
- **`Brand`:**
  - `unfundedCampaignCredits Int @default(0)` — repeatable credit balance.
  - `unfundedAccessExpiresAt DateTime?` — optional pass expiration (`null` = no expiry while credits > 0).
  - Relations: `unfundedAccessCodes UnfundedAccessCode[]`, `unfundedCodeRedemptions UnfundedCodeRedemption[]`.
- **`Campaign`:**
  - `fundingMode CampaignFundingMode @default(PREPAID)` — immutable once submitted.
  - `perksSummary String?` — optional non-cash perks description shown to creators.
  - `unfundedCreditConsumed Boolean @default(false)` — guards idempotent credit deduction on submit and restoration on admin rejection.
- **`UnfundedAccessCode` & `UnfundedCodeRedemption`:**
  - `UnfundedAccessCode`: `id`, `code` (unique uppercase), `creditsGranted`, `maxRedemptions`, `usedCount`, `expiresAt?`, `brandId?` (optional brand lock), `isRevoked`, `createdByAdminId`, `createdAt`.
  - `UnfundedCodeRedemption`: `@@unique([codeId, brandId])` prevents double-redemption by the same brand.
- **Migration:** `prisma/migrations/20261217132500_add_unfunded_campaigns_and_partner_passes/migration.sql`.

## Backend & Financial Guards

- **Partner Pass Service (`lib/brand/unfunded-access.ts`, `lib/brand/unfunded-access-math.ts`):**
  - `hasActiveUnfundedAccess(brand, now)` checks `unfundedCampaignCredits > 0` and expiry.
  - `redeemUnfundedAccessCode(brandId, userId, rawCode)` runs in a `Serializable` transaction, validates code status/expiry/maxRedemptions/optional `brandId` lock, records `UnfundedCodeRedemption`, increments `usedCount` and `Brand.unfundedCampaignCredits`, and sets/extends `unfundedAccessExpiresAt`.
- **Brand Campaigns (`lib/brand/campaigns.ts`, `lib/brand/campaigns-math.ts`):**
  - `UNFUNDED` campaigns allow `budgetSantim = 0`, `cpmSantim = null`, `flatFeeSantim = 0`, `minViews = 0` (automatically forced to `0`), and optional `perksSummary` only when `hasActiveUnfundedAccess` is true; `fundingMode` is locked once `reviewStatus !== "DRAFT"`.
  - `submitBrandCampaign` bypasses `ledgerEntries.length === 0`, atomically decrements `Brand.unfundedCampaignCredits` by `1`, and sets `unfundedCreditConsumed = true`.
  - `deriveBrandCampaignStage` skips `AWAITING_DEPOSIT` for `UNFUNDED`.
- **Checkout, Webhooks & Refunds:**
  - `POST /api/brand/campaigns/[id]/checkout` returns `400` for `UNFUNDED`.
  - `POST /api/webhooks/jami` ignores deposit settlement for `UNFUNDED`.
  - `lib/brand/refunds.ts` and `lib/brand/refunds-math.ts` skip `UNFUNDED` campaigns.
- **Admin Lifecycle (`lib/admin/campaigns.ts`):**
  - `reviewAdminCampaign` and `publishAdminCampaign` skip deposit/wallet checks and **never** insert `0`-santim ledger/wallet rows; `UNFUNDED` campaigns transition directly to `LIVE` with `platformFeePercent = 0`.
  - On `REJECTED`, if `unfundedCreditConsumed` is true, `+1` credit is atomically restored to `Brand.unfundedCampaignCredits` and `unfundedCreditConsumed` resets to `false`.

## Admin & Brand UI

- **Admin (`/admin/brands`, `app/api/admin/brands/**`, `app/api/admin/unfunded-codes/**`):**
  - Search brands, grant/adjust `+N` credits, set/clear expiry, revoke access, and generate/copy/revoke Partner Pass codes and magic links (`/brand/account?pass=CODE`).
  - `/admin/campaigns` and `/admin/campaigns/[id]` label `UNFUNDED` campaigns as `Community (Unfunded)` and hide paid deposit warnings.
- **Brand Account (`/brand/account`, `/api/brand/unfunded-pass`, `components/brand/brand-partner-pass-card.tsx`):**
  - Displays remaining credits & expiry and redeems Partner Pass codes (auto-prefilled from `?pass=CODE`). Also supports `/brand/campaigns/new?pass=CODE` auto-redeeming on arrival and pre-selecting `UNFUNDED` mode.
- **Brand Campaign Form & Detail (`components/brand/brand-campaign-form.tsx`, `components/brand/brand-campaign-detail.tsx`):**
  - Step 0 shows `Campaign Mode: Paid (Prepaid) | Community (Free / Just for Love)` **only** to brands with active Partner Pass access (or existing `UNFUNDED` drafts).
  - Step 1 hides `Min views per post` (forced to `0`).
  - Step 2 keeps the paid inputs visible in `disabled` / `readOnly` state (`0` / `Not required`) and adds optional `Creator perks & shoutouts`.
  - Step 3 keeps the 4-card `Campaign config` layout (`0 ETB (Free)`) and submits directly without checkout.
  - `BrandCampaignDetail` hides `"Payment not verified"`, JamiDev checkout, `"Budget spent"`, `Min views / post`, and ledger settlement rows for `UNFUNDED` campaigns.

## Creator Discovery, Consent & Settlement

- **Discovery (`lib/campaigns/public.ts`, `app/(creator)/discover/page.tsx`, `components/campaigns/campaign-card.tsx`, `app/globals.css`):**
  - Discover defaults to **Paid (`PREPAID`)** campaigns, with a dedicated **`Community (Free)`** filter tab (and `All` option) so creators opt into unpaid campaigns intentionally. `UNFUNDED` campaigns remain visible when `remainingBudgetSantim === 0`.
  - `CampaignCard` displays a `Community · Just for Love` badge with GPU-composited `.lovely-shimmer` and `.lovely-heart-pulse` animations (gated by `prefers-reduced-motion: reduce`).
- **Detail & Submission (`app/(creator)/campaigns/[id]/page.tsx`, `lib/campaigns/submissions.ts`, `components/campaigns/clip-submission-dialog.tsx`):**
  - Bypasses `remainingBudgetSantim <= 0` blocks for `UNFUNDED` and requires an explicit unpaid opt-in checkbox in `ClipSubmissionDialog`.
- **Clips, Wallet, Notifications & Settlement (`app/(creator)/clips/page.tsx`, `lib/ledger/wallet.ts`, `worker/jobs/live-views.ts`, `worker/jobs/telegram-broadcast.ts`, `worker/jobs/settlement.ts`, `lib/telegram/notify.ts`, `lib/reports/public-report-math.ts`):**
  - Clips and Wallet hide `"0 ETB · Est. pending"` / `"Eligible for payout"` for `UNFUNDED` clips and exclude them from `activeApprovedClipsCount`.
  - Settlement marks `UNFUNDED` submissions `SETTLED` with `payoutSantim = 0`, skips ledger/referral-bonus writes, and sends `notifyUnfundedCampaignSettled` thank-you + final-views notifications.

## Implementation Status

- **Implemented & Unit-Tested:** `npm test` (59/59 including `tests/unfunded-campaigns.test.ts`), `npx tsc --noEmit`, and focused ESLint on all touched files pass.
- **Pending External Step:** Apply `prisma/migrations/20261217132500_add_unfunded_campaigns_and_partner_passes/migration.sql` (or `npx prisma db push` in dev) to `DATABASE_URL` before running `npm run build` / live UI verification.

