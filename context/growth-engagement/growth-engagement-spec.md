# Growth, Retention & Shareability Implementation Spec

Read `context/architecture-context.md`, `context/code-standards.md`, and `context/ui-context.md` before implementing.

---

## 1. Purpose & Product Goals

This specification turns the product review findings into an actionable, phased implementation plan to improve KlipET across three pillars:

1. **Simple (Easy to use & understand):** Remove onboarding dead-ends when submitting clips, replace generic rules with campaign-specific Do's & Don'ts, and explain payout/settlement mechanics inline.
2. **Slightly Addictive (Reasons to come back):** Give creators a live progress loop between submission and campaign close (live verified views, `minViews` progress, estimated pending earnings, and proactive Telegram alerts).
3. **Sharable (Natural viral moments):** Extend the existing `PayoutCardDialog` and `PublicReportView` with view-milestone cards, dynamic OpenGraph images, campaign share + referral links, and a public creator portfolio (`/u/[handle]`).

---

## 2. Phased Implementation Instructions

### Phase 1 — Live Clip Tracker & Estimated Pending Earnings (High Impact)

**Problem:** Creators see `0.00 ETB` and only `baselineViews` on `APPROVED` clips until a campaign closes, making the app feel static.

#### 3.1 Schema (`prisma/schema.prisma`)
Add optional tracking columns to `Submission` (no breaking changes to settlement):
- `latestViews Int?` — most recent verified view count fetched by the worker.
- `latestViewsAt DateTime?` — timestamp of last view sync.

#### 3.2 Shared Math (`lib/campaigns/submissions.ts` or `lib/ledger/balance-math.ts`)
- Add a pure helper `estimateSubmissionEarningsSantim(submission, campaign)` using integer `santim` math:
  - `gainedViews = Math.max(0, (latestViews ?? baselineViews ?? 0) - (baselineViews ?? 0))`
  - If `latestViews < campaign.minViews`, return `0` (and expose `viewsRemaining = campaign.minViews - latestViews`).
  - Otherwise compute `flatFeeSantim + Math.floor((gainedViews * (cpmSantim ?? 0)) / 1000)`, capped by `capPerPostSantim`.

#### 3.3 Worker Job (`worker/`)
- Register a `pg-boss` cron job `sync-live-submission-views` (e.g., every 2–4 hours).
- Query `APPROVED` submissions on `LIVE` campaigns, call existing social stats clients (`lib/social/tiktok.ts`, `instagram.ts`, `youtube.ts`), and update `latestViews` and `latestViewsAt`.
- Never run this loop inside Next.js HTTP route handlers.

#### 3.4 UI Updates
- **`app/(creator)/clips/page.tsx`:**
  - On `APPROVED` clips, display:
    - `latestViews` (and delta since `baselineViews`)
    - Progress bar toward `campaign.minViews` (e.g., `"3,400 / 5,000 min views"`)
    - `"Est. pending: X ETB"` badge (labeled clearly as an estimate until settlement).
- **`components/wallet/wallet-dashboard.tsx`:**
  - Add an `"Estimated pending"` summary card alongside `"Available balance"` showing the sum of estimated earnings across active `APPROVED` clips, with a link to `/clips`.

---

### Phase 2 — Guided Submission Onboarding & Real Do's/Don'ts

**Problem:** `ClipSubmissionDialog` blocks creators who haven't linked a social account or Telebirr yet, and `CampaignDetailPage` shows generic placeholder Do's & Don'ts.

#### 3.1 Schema & Brand Form
- Add optional `dosRules String[]` and `dontsRules String[]` (or `dosText String?` / `dontsText String?`) to `Campaign` in `prisma/schema.prisma`.
- Update `lib/brand/campaign-form.ts`, `lib/brand/campaigns.ts`, and `components/brand/brand-campaign-form.tsx` so brands can enter specific Do's & Don'ts when creating/editing campaigns.
- In `app/(creator)/campaigns/[id]/page.tsx`, render the campaign's `dosRules` / `dontsRules` when present, falling back to existing copy only if empty.

#### 3.2 Guided Submission Checklist (`components/campaigns/clip-submission-dialog.tsx`)
- When `accounts.length === 0` or `!hasTelebirrPhone`, render an inline 3-step checklist inside the dialog instead of a disabled submit state:
  1. Link your TikTok / Instagram / YouTube account (deep-link to `/profile#social-accounts`).
  2. Add your Telebirr payout number (deep-link to `/profile#telebirr`).
  3. Paste your post URL & submit.
- Add concise `?` info tooltips on `CPM`, `ET audience %`, and `Baseline views` in `app/(creator)/campaigns/[id]/page.tsx`.

---

### Phase 3 — Shareable Campaign Links & Creator Referral Loop

**Problem:** Creators have no one-tap way to share a campaign or earn from inviting other clippers.

#### 3.1 Schema (`prisma/schema.prisma`)
- Add `referredByUserId String?` on `User` (indexed, optional self-relation).
- Add `ReferralReward` table (or track via `LedgerEntry` with a new `LedgerEntryType` such as `REFERRAL_BONUS` if approved by ledger invariants) with unique constraint on `(referredUserId)` so a creator's first-settlement bonus can only be credited once.

#### 3.2 Referral Capture & Attribution
- Add a `"Share campaign"` button on `app/(creator)/campaigns/[id]/page.tsx` that copies `https://<host>/campaigns/<id>?ref=<publicHandle>` (or opens `navigator.share` / Telegram share URL `https://t.me/share/url?...`).
- On sign-up (`/sign-up` and Telegram login), read the `ref` cookie/query param and persist `referredByUserId` on the new `User` (prevent self-referral).
- During `settle-campaign` in `worker/`, when a creator settles their first paid clip (`payoutSantim > 0`), atomically credit the referrer's ledger bonus inside `prisma.$transaction(...)`.

---

### Phase 4 — Proactive Telegram Alerts

**Problem:** `lib/telegram/notify.ts` only sends reactive messages (clip reviewed, payout sent).

#### 4.1 Opt-in Preferences
- Add `campaignAlertsEnabled Boolean @default(true)` (or granular alert flags) on `User` / profile settings (`components/profile/profile-settings.tsx`).

#### 4.2 New Templates (`lib/telegram/notify.ts`) & Worker Triggers
- **New Campaign Match:** When an admin publishes a `LIVE` campaign, enqueue `telegram-campaign-broadcast` (already throttled at <= 25 msg/sec) to notify opted-in creators who have linked a matching platform.
- **Milestone Crossed:** Inside `sync-live-submission-views`, when `latestViews` crosses `campaign.minViews` for the first time, send a Telegram message: *"Your clip for [Campaign] just passed [minViews] views and is now eligible for payout!"*
- **80% Budget Claimed:** When a campaign's remaining budget drops below 20%, notify creators who viewed/bookmarked or haven't submitted yet (throttled via `pg-boss`).

---

### Phase 5 — Milestone Cards & Dynamic OG Images

**Problem:** `PayoutCardDialog` only works after a withdrawal is `PAID`, and `/report/[publicReportToken]` has text-only link previews.

#### 5.1 Dynamic OG Image for Public Reports
- Add `app/report/[publicReportToken]/opengraph-image.tsx` using Next.js `ImageResponse`:
  - Render campaign title, brand name, total verified views, approved clips, and budget spent using the KlipET dark/Sage/Pine palette.
  - Update `app/report/[publicReportToken]/page.tsx` `twitter.card` to `"summary_large_image"`.

#### 5.2 View-Milestone Share Cards
- Extract the canvas drawing primitives from `components/wallet/payout-card-dialog.tsx` into a shared helper `lib/share/canvas-cards.ts`.
- Add a `"Share milestone"` trigger in `app/(creator)/clips/page.tsx` when a clip reaches 10K, 50K, or 100K verified views, reusing the same 1080×1920 / 1080×1080 download + `navigator.share` UX.

---

### Phase 6 — Public Creator Portfolio (`/u/[handle]`) & Campaign Top Clips

#### 6.1 Public Creator Portfolio
- Create `app/u/[handle]/page.tsx`:
  - Show `publicHandle`, linked platforms (handles only, never tokens/phone/email), total verified views, total settled clips, and top-performing settled clips.
  - Include `generateMetadata` for bio link previews.

#### 6.2 Campaign Top Clips Showcase
- In `app/(creator)/campaigns/[id]/page.tsx`, optionally display up to 3–5 top `APPROVED`/`SETTLED` clips (post link + platform + verified views, no private creator PII) so new clippers can study what performs well.

---

## 3. Non-Negotiable Invariants

1. **Money in `santim` only:** All estimated and settled earnings must use integer `santim` arithmetic and `formatEtb()`.
2. **Append-only `ledger_entries`:** Never `UPDATE` or `DELETE` ledger rows; any referral or bonus credit must be a new `LedgerEntry` inside `prisma.$transaction(...)`.
3. **No heavy work in HTTP handlers:** View syncing and Telegram broadcasts run exclusively in `worker/` via `pg-boss`.
4. **English-only copy & semantic tokens:** Follow `context/ui-context.md` (`bg-surface`, `text-copy-primary`, `text-brand`, etc.)—no hardcoded hex colors in components.
5. **Strict TypeScript & Zod:** Validate all new query params and request bodies with Zod; no `any`.

---

## 4. Verification Checklist

For each implemented phase:
- Run `npm test` (`tsx --test tests/*.test.ts`) and add unit tests for new math/attribution helpers (e.g., `estimateSubmissionEarningsSantim`, referral idempotency).
- Run `npm run lint` and `npx next typegen && npm run build` (or `tsc --noEmit`) to verify zero TypeScript or Next.js build errors.
- Update `context/progress-tracker.md` after each completed phase.

