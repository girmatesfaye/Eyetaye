# KlipET Retention Improvement Roadmap

This roadmap translates the behavioral audit into prioritized, implementation-ready phases. All improvements preserve KlipET's existing architecture, `LedgerEntry` financial integrity, Telebirr payout workflows, and Telegram-first Ethiopian mobile UX.

---

## Priority Overview

| Priority | Focus | Target Outcome |
| :--- | :--- | :--- |
| **P0 (Critical)** | Close blind spots: Product Analytics, Brand Lifecycle Notifications, Creator Onboarding Checklist, Post-Submission Next Actions | Establish baseline retention measurement; stop silent brand drop-off; improve creator activation. |
| **P1 (High)** | Personalization & Effort Reduction: Personalized `/discover`, Auto-select in `ClipSubmissionDialog`, Brand 1-Click Re-Run, In-App Notification Inbox | Increase clips-per-creator and repeat brand campaigns. |
| **P2 (Medium)** | Investment & Variable Rewards: Earned Creator Badges, Referral Progress UI, Brand Lifecycle Stepper, Wire `campaignAlertsEnabled` | Deepen switching costs and organic creator referrals. |
| **P3 (Low)** | Scale & Optimization: Weekly Creator Digest, Admin Queue SLA/Batch Triage, Low-Bandwidth Image/List Mode | Improve long-term D30 retention and ops efficiency. |

---

## Phase 1: Measurement & High-Impact Loops (P0)

### 1.1 Product Analytics Foundation
- **Problem:** 0% visibility into funnel drop-offs, D1/D7/D30 retention, or Telegram notification click-throughs.
- **Current Implementation:** None.
- **Desired Behavior:** Lightweight, privacy-safe event tracking (`trackEvent`) capturing core Creator, Brand, and Admin actions (see `docs/retention-analytics-plan.md`).
- **Frontend/Backend:** Add `lib/analytics/track.ts` + `POST /api/events` (or PostHog/self-hosted endpoint) writing to an `AnalyticsEvent` table or external sink.
- **Acceptance Criteria:** All 15 P0 events fire reliably without blocking UI or failing on network errors; low-bandwidth friendly (batched/beacon).
- **Complexity:** Medium | **Dependencies:** None.

### 1.2 Brand Lifecycle Notifications (Telegram + Email)
- **Problem:** Brands have no automated notification when their campaign is reviewed, low on budget, or settled.
- **Current Implementation:** `lib/telegram/notify.ts` only notifies creators and admins; `lib/email/mailer.ts` is used for auth only.
- **Desired Behavior:** Notify brand `submittedBy` / `OWNER` members on: (1) Campaign `APPROVED` / `CHANGES_REQUESTED` / `REJECTED`, (2) Budget < 20% remaining, (3) Campaign `CLOSED` (with `/report/[publicReportToken]` link).
- **Backend:** Add `notifyBrandCampaignStatus`, `notifyBrandLowBudget`, `notifyBrandCampaignSettled` in `lib/telegram/notify.ts` and email fallbacks in `lib/email/mailer.ts`. Trigger from `app/api/admin/campaigns/[id]/route.ts`, `worker/jobs/live-views.ts`, and `worker/jobs/settlement.ts`.
- **Acceptance Criteria:** Brand receives notification within 60s of state transition; respects `alertsEnabled`.
- **Complexity:** Low–Medium | **Dependencies:** None.

### 1.3 Creator "Start Earning" 3-Step Onboarding Checklist
- **Problem:** New creators land on `/discover` without clear guidance on prerequisites (Social Account + Telegram + First Clip).
- **Current Implementation:** Only `TelegramConnectBanner` (`components/layout/telegram-connect-banner.tsx`) exists.
- **Desired Behavior:** Dismissible 3-step progress card on `/discover` and `/clips` showing completion state for: (1) Link TikTok/Instagram/YouTube, (2) Connect Telegram, (3) Submit first clip.
- **Frontend:** New `components/creator/onboarding-checklist.tsx` reading `/api/me` + submission count.
- **Acceptance Criteria:** Automatically hides once all 3 steps are complete; each incomplete step has a 1-click CTA.
- **Complexity:** Low | **Dependencies:** None.

### 1.4 Post-Submission "Keep Momentum" Strip
- **Problem:** Submitting a clip ends in a toast with no next action.
- **Current Implementation:** `components/campaigns/clip-submission-dialog.tsx` closes on success.
- **Desired Behavior:** After submission, display 2–3 matching live campaigns (excluding the one just submitted to) inside a success state or inline banner.
- **Frontend/Backend:** Return 3 matching campaigns from `POST /api/submissions` or fetch `/api/campaigns?limit=3&exclude=...`.
- **Acceptance Criteria:** Creator can click straight into the next eligible campaign in 1 tap.
- **Complexity:** Low | **Dependencies:** None.

---

## Phase 2: Effort Reduction & Personalization (P1)

### 2.1 Personalized `/discover` Feed ("Recommended for You")
- **Problem:** `/discover` ignores the creator's `User.languages`, `User.categories`, and linked `SocialAccount` platforms.
- **Current Implementation:** `app/(creator)/discover/page.tsx` and `lib/campaigns/public.ts` only filter by URL query params.
- **Desired Behavior:** When logged in as a `CREATOR`, add an "Eligible for me" toggle/section that prioritizes campaigns matching the creator's linked platforms and profile languages/categories.
- **Acceptance Criteria:** Creators with linked TikTok + Amharic see matching campaigns first; unauthenticated visitors see standard public feed.
- **Complexity:** Medium | **Dependencies:** None.

### 2.2 Auto-Select Platform & Account in `ClipSubmissionDialog`
- **Problem:** Creators must manually select platform/account even when the pasted URL uniquely identifies it.
- **Current Implementation:** `components/campaigns/clip-submission-dialog.tsx` + `lib/campaigns/platform-url.ts`.
- **Desired Behavior:** On URL paste, auto-detect platform and pre-select the creator's `SocialAccount` if they have exactly 1 account on that platform.
- **Acceptance Criteria:** Reduces clip submission to Paste URL → Click Submit for single-account creators.
- **Complexity:** Low | **Dependencies:** None.

### 2.3 Brand 1-Click "Re-Run Campaign"
- **Problem:** Brands must re-enter all campaign fields to launch a similar campaign.
- **Current Implementation:** `app/brand/campaigns/new/page.tsx` + `components/brand/brand-campaign-form.tsx`.
- **Desired Behavior:** Add "Re-run Campaign" button on `components/brand/brand-campaign-detail.tsx` that navigates to `/brand/campaigns/new?from=<campaignId>` and pre-fills title, brief, rules, platforms, categories, languages, and rates.
- **Acceptance Criteria:** Creates a fresh `DRAFT` with a new `depositRefCode` and `publicReportToken` (never mutates the old campaign).
- **Complexity:** Low | **Dependencies:** None.

### 2.4 In-App Notification Inbox
- **Problem:** Creators without Telegram miss all async updates.
- **Current Implementation:** No in-app notification storage or UI.
- **Desired Behavior:** Add `Notification` model in Prisma (`userId`, `type`, `title`, `body`, `href`, `readAt`, `createdAt`) and a bell icon in `CreatorShell` / `BrandShell`.
- **Complexity:** Medium | **Dependencies:** Phase 1.2.

---

## Phase 3: Investment & Variable Rewards (P2)

- **3.1 Earned Creator Milestones / Badges:** Derive and display milestones ("First Paid Clip", "10K Views", "100K Views") on `/clips` and `/u/[handle]`.
- **3.2 Referral Progress Visibility:** Show referred creators' status (Signed Up → First Clip Submitted → Settled) on `/profile` or `/wallet`.
- **3.3 Brand Campaign Lifecycle Stepper:** 4-step visual progress bar (`Draft` → `Review` → `Fund` → `Live`) on `brand-campaign-detail.tsx`.
- **3.4 Wire `User.campaignAlertsEnabled`:** Respect `campaignAlertsEnabled` in `worker/jobs/telegram-broadcast.ts` and expose toggle in `profile-settings.tsx`.

---

## Phase 4: Long-Term Retention & Ops Scale (P3)

- **4.1 Weekly Creator Telegram Digest:** Summarizes views gained, pending estimated ETB, and top 2 new matching campaigns for active/dormant creators.
- **4.2 Admin Queue SLA & Batch Triage:** Show submission age in `components/admin/moderation-queue.tsx` and `withdrawal-queue.tsx`.
- **4.3 Low-Bandwidth Mode:** Optimize campaign cover images and add compact list view for slow mobile connections.

