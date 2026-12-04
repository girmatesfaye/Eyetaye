# KlipET Product Retention Audit (Behavioral Design Assessment)

> **Scope & Disclaimer:** This audit evaluates **implementation alignment** of the existing KlipET codebase against six behavioral design principles (1. The Itch, 2. The Lazy Thumb, 3. The Paved Path, 4. The Slot Machine, 5. The Bottomless Pit, 6. The Piggy Bank). Implementation alignment measures what is built and shipped in code today—it is **not** a measure of actual user retention effectiveness, which requires production behavioral telemetry (see `docs/retention-analytics-plan.md`).

---

## Executive Summary

KlipET has a solid transactional and financial foundation: Next.js 16 App Router, PostgreSQL/Prisma with an immutable `LedgerEntry` system, `pg-boss` background workers for view polling (`worker/jobs/live-views.ts`), settlement (`worker/jobs/settlement.ts`), and Telegram campaign broadcasts (`worker/jobs/telegram-broadcast.ts`), plus Telebirr payout workflows and OAuth integrations for TikTok, Instagram, and YouTube.

However, from a **behavioral retention** standpoint, the product is heavily transactional and reactive:
- **Creators** receive Telegram alerts for new campaigns and clip status changes, and can track live views on `/clips`, but lack an in-app notification center, personalized campaign matching ("For You"), onboarding checklists, streak/momentum mechanics, and post-settlement next-step loops.
- **Brands** have a clean analytics overview (`components/brand/brand-overview-dashboard.tsx`) and shareable public reports (`app/report/[publicReportToken]/page.tsx`), but receive **zero** automated Telegram/email notifications when campaigns are approved, low on budget, or settled, and have no campaign duplication ("Re-run campaign") or creator-rebooking flows.
- **Admins** have strong operational queues (moderation, appeals, withdrawals, reconciliation) and Telegram alerts for new submissions/appeals, but lack SLA/aging indicators and batch/keyboard-driven triage.
- **Product Analytics** is **0% implemented**—there is no event tracking anywhere in the codebase.

---

## 1. The Itch — Reasons to Return

*Principle: Give users legitimate, timely, high-signal reasons to open the app or bot again without manipulative urgency or fake notifications.*

### Already Implemented
- **Telegram Campaign Broadcasts:** `worker/jobs/telegram-broadcast.ts` (`runTelegramCampaignBroadcast`) sends live campaign alerts to creators who have `telegramChatId`, `alertsEnabled: true`, and matching `languages` / `categories`, with a direct deep-link button (`View Campaign`).
- **Event-Driven Creator Telegram Alerts:** `lib/telegram/notify.ts` implements:
  - `notifyClipApproved` / `notifyClipRejected`
  - `notifyMinViewsReached` (triggered when a clip crosses `campaign.minViews`)
  - `notifyLowCampaignBudget` (triggered when remaining budget drops below 20%)
  - `notifyCampaignSettled`
  - `notifyPayoutSent` / `notifyPayoutFailed`
  - `notifyAppealResolved`
- **Admin Telegram Alerts:** `notifyAdminNewSubmission` and `notifyAdminNewAppeal` in `lib/telegram/notify.ts`.
- **Telegram Connection Prompt:** `components/layout/telegram-connect-banner.tsx` prompts email-registered creators who haven't linked Telegram yet.

### Partially Implemented
- **Granular Notification Preferences:** `prisma/schema.prisma` defines both `alertsEnabled` and `campaignAlertsEnabled` on `User`, but `worker/jobs/telegram-broadcast.ts` only checks `alertsEnabled`, leaving `campaignAlertsEnabled` unused.
- **Creator Leaderboard:** `components/profile/creator-leaderboard.tsx` and `components/landing/landing-leaderboard.tsx` exist, but there are no rank-change or weekly-summary triggers to bring creators back.

### Completely Missing
- **In-App Notification Center (Bell / Inbox):** No notification model or UI exists in `CreatorShell`, `BrandShell`, or `AdminShell`; users who don't link Telegram (or who dismiss `TelegramConnectBanner`) miss all async updates.
- **Brand Lifecycle Notifications:** Brands receive **no** Telegram or email notifications when:
  - Their campaign is `APPROVED`, `REJECTED`, or `CHANGES_REQUESTED` by an admin.
  - Their campaign budget drops below 20% (`lowBudgetAlertedAt` only notifies creators/admins, not the brand).
  - Their campaign enters `SETTLING` or `CLOSED` (with a link to `/report/[publicReportToken]`).
- **Creator Re-Engagement / Digest:** No weekly earnings/views digest or "new campaigns matching your language/category" summary for creators who haven't submitted in 7+ days.

### Recommended Improvements & Impact
1. **Brand Lifecycle Notifications (Telegram + Email):** Notify brand owners on review decisions, 20% budget remaining, and settlement completion. *Impact:* Reduces brand drop-off between draft submission and funding/re-running campaigns.
2. **In-App Notification Inbox:** Add a lightweight `Notification` table and bell popover in `CreatorShell` and `BrandShell`. *Impact:* Ensures creators without Telegram still experience the "Itch" loop on return visits.
3. **Wire `campaignAlertsEnabled`:** Respect `campaignAlertsEnabled` in `runTelegramCampaignBroadcast` and expose it in `components/profile/profile-settings.tsx`.

---

## 2. The Lazy Thumb — Reduce User Effort

*Principle: Minimize taps, typing, and cognitive load—especially on mobile devices and low-bandwidth Ethiopian connections.*

### Already Implemented
- **One-Tap Auth Options:** `components/auth/google-login-button.tsx` and `components/auth/telegram-login-button.tsx` reduce sign-up friction compared to email/password.
- **Mobile-First Navigation & Responsive Shells:** `components/layout/creator-shell.tsx`, `brand-shell.tsx`, `admin-shell.tsx`.
- **URL Auto-Parsing & Platform Detection:** `lib/campaigns/platform-url.ts` validates and extracts platform post IDs from pasted URLs in `components/campaigns/clip-submission-dialog.tsx`.
- **Shareable Milestone & Payout Cards:** `components/clips/share-milestone-button.tsx`, `components/wallet/payout-card-dialog.tsx`, and `lib/share/canvas-cards.ts` generate ready-to-share images client-side.

### Partially Implemented
- **Discover Filtering:** `app/(creator)/discover/page.tsx` supports type, platform, language, category, and search query (`q`), but requires full URL query navigation and lacks saved filter presets or "Eligible for me" one-tap filtering (filtering to campaigns matching the creator's linked `SocialAccount` platforms).
- **Clip Submission:** `components/campaigns/clip-submission-dialog.tsx` requires manual URL pasting and account selection even when the creator only has one linked account for that platform.

### Completely Missing
- **1-Click "Duplicate / Re-Run Campaign" for Brands:** Brands must fill out `components/brand/brand-campaign-form.tsx` from scratch every time.
- **Auto-Select Single Social Account:** If a creator has only 1 linked account on the detected platform, pre-select it automatically in `ClipSubmissionDialog`.
- **Telebirr Phone Pre-Fill:** `User.telebirrPhone` is stored, but withdrawal/profile flows can be streamlined further with saved default payout confirmation.
- **Low-Bandwidth / Data-Saver Considerations:** No explicit skeleton/lightweight list mode or image lazy-loading audit for heavy campaign cover images on 3G connections.

### Recommended Improvements & Impact
1. **"Eligible for Me" Default/Quick Filter on `/discover`:** Filter campaigns by the creator's linked `SocialAccount` platforms and profile `languages`. *Impact:* Cuts time-to-first-eligible-campaign from ~30s to <3s.
2. **1-Click "Re-Run Campaign" in Brand Dashboard:** Pre-fill `app/brand/campaigns/new` from an existing campaign ID. *Impact:* Directly increases repeat brand campaign creation.
3. **Auto-Select Platform & Account in `ClipSubmissionDialog`:** Detect platform from pasted URL and auto-select the matching `SocialAccount` if only one exists.

---

## 3. The Paved Path — Guide Users Naturally

*Principle: Make the next right step obvious from the moment a user lands, removing dead ends and ambiguity.*

### Already Implemented
- **Role-Based Routing & Auth Guards:** `app/(creator)/layout.tsx`, `app/brand/layout.tsx`, `app/admin/layout.tsx`, and `app/admin/2fa/page.tsx` enforce clean role boundaries.
- **Telegram Connect Banner:** `components/layout/telegram-connect-banner.tsx` guides email-registered creators to link Telegram.
- **Empty States with CTAs:** `app/(creator)/clips/page.tsx` shows "No clips submitted yet" with a "Browse campaigns" CTA.
- **Campaign Detail Rules:** `dosRules` and `dontsRules` on `Campaign` clearly communicate what brands expect.

### Partially Implemented
- **Creator Onboarding:** A new creator lands on `/discover`, but there is no guided onboarding checklist showing the 3 required steps before earning: (1) Link a social account (TikTok/Instagram/YouTube), (2) Link Telegram for instant alerts, (3) Submit first clip.
- **Brand Campaign Creation:** `components/brand/brand-campaign-form.tsx` handles creation, and `lib/brand/bank-instructions.ts` provides deposit instructions, but the handoff from `DRAFT` → `SUBMITTED` → `APPROVED` → `LIVE` (funding via JamiDev or bank deposit) lacks a visual stepper/progress bar in `components/brand/brand-campaign-detail.tsx`.

### Completely Missing
- **Creator Onboarding Progress Bar:** No persistent, dismissible checklist for creators with 0 submissions or 0 linked social accounts.
- **Brand Campaign Lifecycle Stepper:** No visual 4-step stepper (`Draft` → `Admin Review` → `Fund Escrow` → `Live & Settling`) on `brand-campaign-detail.tsx`.
- **Pre-Submission Eligibility Check:** On campaign pages, creators without a matching linked `SocialAccount` aren't proactively shown a 1-click "Connect TikTok/YouTube to submit" inline prompt before opening the dialog.

### Recommended Improvements & Impact
1. **Creator "Start Earning" 3-Step Checklist:** Show on `/discover` and `/clips` until the creator has (a) 1+ linked `SocialAccount`, (b) Telegram linked, and (c) 1+ `Submission`. *Impact:* Increases creator activation (signup → first submission).
2. **Brand Campaign Lifecycle Stepper:** Add a 4-stage visual stepper to `components/brand/brand-campaign-detail.tsx`. *Impact:* Reduces brand confusion during review and deposit phases.

---

## 4. The Slot Machine — Meaningful Variable Rewards

*Principle: Provide authentic, earned variability—such as live view growth, milestone unlocks, and performance-based earnings—without manipulative gambling mechanics.*

### Already Implemented
- **Live View Tracking & Estimated Earnings:** `worker/jobs/live-views.ts` polls YouTube/TikTok/Instagram views, updates `Submission.latestViews` and `latestViewsAt`, and `app/(creator)/clips/page.tsx` + `lib/campaigns/live-stats-math.ts` (`estimateSubmissionEarningsSantim`) show real-time estimated pending earnings.
- **Min-Views Milestone:** Crossing `campaign.minViews` triggers `notifyMinViewsReached` via Telegram.
- **Referral Bonus:** `ReferralReward` in `prisma/schema.prisma` and `lib/referrals.ts` credit a one-time bonus when a referred creator settles their first paid clip.
- **Creator Leaderboard:** `components/profile/creator-leaderboard.tsx` ranks top creators.

### Partially Implemented
- **Milestone Celebrations:** `ShareMilestoneButton` (`components/clips/share-milestone-button.tsx`) lets creators share milestones, but there is no in-app visual celebration (e.g., badge/highlight) when a clip crosses `minViews` or hits `capPerPostSantim`.

### Completely Missing
- **Performance Tiers / Creator Badges:** No earned badges (e.g., "First Paid Clip", "10K Views Club", "100K Views Club", "Top 10% Earner").
- **Campaign "Hot / Filling Fast" & Earnings Estimator:** `CampaignCard` (`components/campaigns/campaign-card.tsx`) shows `estimateForTenThousandViews`, which is great, but doesn't show a personalized estimate or "X creators earned on this campaign" social proof.

### Recommended Improvements & Impact
1. **Earned Creator Milestones / Badges:** Display derived milestones on `/clips` and `/u/[handle]` (e.g., "Min Views Unlocked", "10K+ Views", "First Settlement"). *Impact:* Reinforces intrinsic pride and sharing behavior.
2. **Referral Progress Visibility:** Show pending vs. earned referrals on `/profile` or `/wallet` so referrers see when their invited creators are close to settling their first clip.

---

## 5. The Bottomless Pit — Meaningful Next Actions

*Principle: Never leave the user at a dead end after completing a core action; always surface a relevant, high-value next step.*

### Already Implemented
- **Public Report Sharing:** Brands can share `app/report/[publicReportToken]/page.tsx` with stakeholders.
- **Payout Card Sharing:** Creators can generate a payout card via `components/wallet/payout-card-dialog.tsx`.

### Partially Implemented
- **Post-Submission State:** After submitting a clip in `ClipSubmissionDialog`, the dialog closes and shows a toast, leaving the user on the same campaign page without suggesting other matching live campaigns.
- **Post-Withdrawal State:** After requesting a Telebirr withdrawal in `components/wallet/withdraw-dialog.tsx`, the user stays on `/wallet` with no prompt to browse new campaigns to replenish earnings.

### Completely Missing
- **"More Campaigns Like This" / Next-Best-Campaign:** Neither `app/(creator)/campaigns/[id]/page.tsx` nor `app/(creator)/clips/page.tsx` recommends 2–3 similar live campaigns after a creator submits or settles a clip.
- **Brand Post-Campaign Loop:** When a brand's campaign reaches `CLOSED` / settled, there is no "Re-run this campaign" or "Launch follow-up campaign" CTA on `brand-campaign-detail.tsx`.

### Recommended Improvements & Impact
1. **Post-Submission "Keep Momentum" Strip:** After a successful clip submission, show 2–3 matching live campaigns (same category/platform) with a 1-click link. *Impact:* Increases clips-per-active-creator.
2. **Post-Settlement Brand CTA:** On settled campaigns, surface "View Public Report" + "Re-run Campaign" side by side.

---

## 6. The Piggy Bank — Personalization and User Investment

*Principle: As users invest time, preferences, and reputation into the platform, the product becomes more valuable and harder to leave.*

### Already Implemented
- **Creator Profile & Preferences:** `User.languages`, `User.categories`, `User.telebirrPhone`, and `SocialAccount` connections (`components/profile/profile-settings.tsx`).
- **Public Creator Portfolio (`/u/[handle]`):** `app/u/[handle]/page.tsx` gives creators a public-facing profile.
- **Immutable Financial Ledger & Wallet:** `components/wallet/wallet-dashboard.tsx` and `LedgerEntry` provide transparent earnings history.

### Partially Implemented
- **Personalization of `/discover`:** `app/(creator)/discover/page.tsx` supports `language` and `category` query params, but does **not** automatically personalize or prioritize campaigns using the logged-in creator's `User.languages`, `User.categories`, and linked `SocialAccount` platforms.

### Completely Missing
- **Personalized "Recommended for You" Feed:** Creators see the same chronological/featured list regardless of their profile.
- **Creator Track Record / Approval Rate:** Creators and Brands cannot see a creator's verified approval rate, total verified views, or completed campaigns on `/u/[handle]` or in brand/admin views.
- **Brand Saved Defaults / Templates:** Brands cannot save default `dosRules`, `dontsRules`, or target `languages`/`categories` across campaigns.

### Recommended Improvements & Impact
1. **Personalized `/discover` Sorting:** Boost or section campaigns matching the creator's `languages`, `categories`, and linked `SocialAccount` platforms at the top of `/discover`. *Impact:* Higher click-to-submission conversion.
2. **Verified Creator Stats on `/u/[handle]`:** Display total verified views, settled clips count, and approval rate. *Impact:* Builds creator reputation and switching cost.

