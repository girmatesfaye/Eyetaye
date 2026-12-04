# KlipET Retention User Journeys

This document maps the **current** vs. **recommended** end-to-end journeys for Creators, Brands, and Admins, highlighting where behavioral loops currently break and how the roadmap fixes them.

---

## 1. Creator Journey

### Current Journey
1. **Discovery & Sign-Up:** Lands on `/` or `/discover` → signs up via Google, Telegram, or Email (`/sign-up`).
2. **Dead-End Risk #1:** Lands on `/discover` with no linked `SocialAccount` and possibly no Telegram. Only sees `TelegramConnectBanner` (which can be dismissed).
3. **Campaign Selection:** Browses unpersonalized `/discover` list → clicks campaign → reads brief/`dosRules`/`dontsRules`.
4. **Submission:** Opens `ClipSubmissionDialog` → pastes URL → manually picks account → submits → sees toast → **Dead-End Risk #2 (no next campaign suggested)**.
5. **Waiting & Return:** If Telegram is linked, receives `notifyClipApproved` / `notifyMinViewsReached` / `notifyCampaignSettled`. If Telegram is **not** linked, has no in-app notification bell.
6. **Payout & Exit:** Visits `/wallet` → requests Telebirr withdrawal → **Dead-End Risk #3 (no prompt to browse new campaigns)**.

### Recommended Journey
1. **Guided Onboarding (The Paved Path):** Lands on `/discover` → sees 3-step "Start Earning" checklist (Link Social Account → Connect Telegram → Submit First Clip).
2. **Personalized Discovery (The Piggy Bank + Lazy Thumb):** `/discover` highlights "Eligible for Me" campaigns matching linked platforms & languages.
3. **1-Tap Submission (The Lazy Thumb):** Pastes URL → platform & single `SocialAccount` auto-selected → submits.
4. **Momentum Loop (The Bottomless Pit):** Success state shows 2–3 similar live campaigns ("Keep earning while this clip gets reviewed").
5. **Meaningful Variable Rewards (The Slot Machine + The Itch):** Receives Telegram + in-app notification on approval, `minViews` milestone, and settlement; sees earned milestone badges on `/clips` and `/u/[handle]`.
6. **Payout & Re-Engagement:** Withdraws to Telebirr → shares payout card (`PayoutCardDialog`) → sees "New campaigns live today" CTA.

---

## 2. Brand Journey

### Current Journey
1. **Sign-Up & Draft:** Signs up (`/sign-up/brand`) → creates campaign (`/brand/campaigns/new`) → submits for admin review.
2. **Dead-End Risk #1:** Waits for admin approval with **zero** Telegram/email notification when approved, rejected, or `CHANGES_REQUESTED`.
3. **Funding & Live:** Funds via JamiDev or bank deposit (`lib/brand/bank-instructions.ts`).
4. **Monitoring:** Checks `components/brand/brand-overview-dashboard.tsx` manually; **no** alert when budget drops below 20%.
5. **Settlement & Exit:** Campaign settles → **no** notification with `/report/[publicReportToken]` link, and **no** 1-click "Re-run Campaign" button.

### Recommended Journey
1. **Clear Lifecycle Stepper (The Paved Path):** `brand-campaign-detail.tsx` shows 4-step progress: `Draft` → `Admin Review` → `Fund Escrow` → `Live & Settling`.
2. **Automated Lifecycle Alerts (The Itch):** Receives Telegram + email when:
   - Campaign is `APPROVED` (with 1-click "Fund Now" link) or `CHANGES_REQUESTED` (with `reviewNote`).
   - Budget drops below 20% (with option to top up or launch follow-up).
   - Campaign settles (with direct link to `/report/[publicReportToken]`).
3. **1-Click Repeat Loop (The Bottomless Pit + Lazy Thumb):** On settled campaigns, clicks "Re-run Campaign" → pre-fills `/brand/campaigns/new?from=<id>` → launches next campaign in <60 seconds.

---

## 3. Admin Journey

### Current Journey
1. **Alerts:** Receives Telegram alerts (`notifyAdminNewSubmission`, `notifyAdminNewAppeal`).
2. **Triage:** Logs into `/admin` (with 2FA) → processes `moderation-queue.tsx`, `appeals-queue.tsx`, `withdrawal-queue.tsx`, `reconciliation-view.tsx`.
3. **Friction:** No SLA/aging indicators on pending items; no creator approval-rate context during moderation.

### Recommended Journey
1. **Prioritized Triage:** Moderation and withdrawal queues display item age (e.g., `2h ago`, `>24h SLA`) and creator's historical approval rate.
2. **Faster Resolution:** Keyboard/quick-action approve/reject with saved rejection reason templates, keeping creator feedback fast and consistent.

