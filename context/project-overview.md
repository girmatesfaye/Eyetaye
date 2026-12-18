# KlipET

**Tagline:** Clip. Post. Earn Verified ETB.

## Overview

KlipET is an Ethiopia-first pay-per-view creator clipping marketplace. Brands fund campaigns in Ethiopian Birr (ETB), creators ("clippers") edit and post short-form videos on their own OAuth-linked TikTok, Instagram Reels, or YouTube Shorts accounts, and creators earn ETB based on API-verified views and Ethiopian audience share.

## Goals

1. Let Ethiopian brands, artists, podcasters, and event promoters buy verified local reach with transparent pricing (configurable 0%, 5%, or 10% platform fee on settled creator payouts, locked per campaign at first submission, funding, or direct admin publish).
2. Let creators sign up effortlessly via Email + Password or Telegram, link social accounts via OAuth, and submit clips on low-bandwidth mobile connections.
3. Verify views strictly through official platform APIs (no manual screenshot claims) and enforce anti-fraud rules before money moves.
4. Settle earnings cleanly at campaign close using an append-only financial ledger.
5. Let creators track settled ETB earnings in a read-only Wallet (automated Telebirr/Bank/M-PESA payouts coming soon).

## Roles & End-to-End Flows

### 1. Creator (Clipper)

1. Registers via Email + Password or Continue with Telegram.
2. Connects Telegram for instant English-language campaign alerts and sets display name, `@username`, campaign content-language preferences, and niches.
3. Links at least one TikTok, Instagram (Professional), or YouTube account via OAuth.
4. Discovers live campaigns via the feed or Telegram Bot alerts.
5. Downloads brand assets, posts the clip externally, and submits the post URL within 24 hours.
6. Receives Approve or Reject (with written reason) via Telegram. Approved posts earn 0 ETB until settlement.
7. At campaign close, API-verified views (once `minViews` is reached) settle into the creator's Wallet.
8. Views settled earnings and settlement history in `/wallet` (automated payout providers to be wired).

### 2. Brand (Advertiser)

1. Registers with email and password; registration creates a brand workspace with the registering user as its owner.
2. Creates a campaign with the brief, assets, targeting, pricing, budget, and written copyright/ownership confirmation, then reviews a creator preview and funding summary.
3. Funds `PREPAID` campaigns before admin review using existing Brand Credit, JamiDev online checkout, or split funding (Brand Credit + JamiDev remainder).
4. Admins review submitted, fully funded campaigns, request content changes as needed, and approve eligible campaigns directly to `LIVE` (triggering Telegram alerts).
5. Tracks campaign review, wallet funding, publishing, performance, and settlement from the authenticated brand workspace; may also share the read-only public report link. Unspent or rejected pre-launch campaign funds return automatically to Brand Credit.

### 3. Admin (Platform Operator)

1. Logs into `/admin` with email, password, and TOTP 2FA.
2. Reviews submitted, funded campaign content, approves eligible campaigns to `LIVE` (triggering Telegram alerts), or requests changes / rejects (returning funds to Brand Credit).
3. Moderates submitted clips (Approve/Reject with written reason), handles appeals, and bans fraudulent accounts.
4. Reviews campaign-end settlement results and closes campaigns.
5. Reviews ledger reconciliation exports and manages Brand Partner Passes and system settings.

## Campaign Types & Pricing Parity

- **Campaigns:** Full 4-type parity (`CLIPPING`, `MUSIC`, `LOGO`, `UGC`) + optional hybrid pricing (`flatFee` + `CPM`), plus `UNFUNDED` ("Community · Just for Love") campaigns unlocked via Admin-granted Brand Partner Pass credits/codes (no cash payout, optional `perksSummary`).
- **Pricing:** CPM (ETB per 1,000 verified views) plus optional flat fee per approved post (`flatFeeSantim` + `cpmSantim`).
- **Controls:** Total budget, `minViews` per post (views do not combine across posts), required `capPerCreatorSantim` on `PREPAID` campaigns (auto-defaults to 20% of budget, max 50% of budget so multiple creators share the pool), optional `capPerPostSantim`, `maxSubsPerDay`, 24-hour submission window, and post-submission view counting only (`finalViews - baselineViews`). Payout eligibility does not depend on viewer geography.

## Scope

This document defines the intended v1 product scope, not a claim that every listed workflow is already implemented. Use `context/progress-tracker.md` and each feature spec's implementation-status section for delivery status.

### In Scope (v1)

- English-only interface across the web app and Telegram bot
- Light and Dark theme toggle
- Email + Password and Telegram Login registration
- OAuth linking for TikTok, Instagram Reels, and YouTube Shorts
- Full 4-type campaign discovery, submission, moderation, and appeals
- Brand email registration, organization workspace, campaign drafts, and authenticated campaign reporting
- Admin review, rights confirmation, bank-deposit verification, and publishing for brand-submitted campaigns
- Telegram Bot for opt-in alerts, rejection notices, and `/campaigns` & `/earnings` commands
- Campaign-end API settlement and append-only santim ledger
- On-demand Telebirr withdrawals (200 ETB minimum) processed via Admin queue
- Authenticated brand campaign dashboard and optional read-only public report link

Campaign content languages remain available for creator preferences and campaign targeting. They do not change the interface or notification language.

### Out Of Scope (v1)

- Online brand checkout (separately gated); Feature 18 introduces Brand Credit and leftover-budget refund workflows, while new externally funded campaigns continue to use manual bank transfer verified by an admin
- Brand team invitations and multi-member workspace administration (the data model supports memberships; initial registration creates one owner)
- Automated Telebirr/Chapa B2C payout API integration (manual admin execution in v1)
- Native iOS/Android apps (mobile-first web app only)
- Screenshot-based view verification
- In-app video editor or raw video hosting (brands provide external/lightweight asset pack links)
