# Architecture Context

## Stack

| Layer           | Technology                                           | Role                                                        |
| --------------- | ---------------------------------------------------- | ----------------------------------------------------------- |
| Framework       | Next.js 16 (App Router) + TypeScript                 | Full-stack monolith with RSC + API Route Handlers           |
| UI              | Tailwind CSS + shadcn/ui + Lucide React              | English-only, Light/Dark mobile-first UI                    |
| Auth            | Custom HTTP-only JWT (`jose`) + Argon2/bcrypt        | Email+Password, Telegram Login HMAC, Admin TOTP 2FA         |
| Database        | PostgreSQL + Prisma (`@prisma/adapter-pg`)           | Relational models, append-only ledger, and job queue        |
| Background Jobs | `pg-boss` (inside PostgreSQL)                        | Throttled Telegram broadcasts, API view sync, settlement    |
| Bot / Alerts    | Telegram Bot API (Webhook)                           | Account linking, campaign alerts, moderation notices        |
| Social APIs     | TikTok Display, Meta Graph, YouTube Data & Analytics | OAuth ownership check, baseline/final views, country share  |
| Hosting         | Single VPS + Managed PostgreSQL                      | Next.js server + standalone `pg-boss` worker via PM2/Docker |

## System Boundaries

- `app/` — Pages, layouts, and API route handlers (`app/api/**`).
- `app/api/telegram/webhook` — Telegram Bot webhook verified by `X-Telegram-Bot-Api-Secret-Token`.
- `worker/` — Standalone Node.js/TypeScript `pg-boss` worker process running background jobs and crons.
- `lib/` — Shared infrastructure: Prisma singleton, JWT session helpers, AES-256-GCM encryption, ledger services, social API clients, and English copy/formatting helpers.
- `components/` — Presentation and interactive UI components only (no direct DB access).
- `prisma/` — Modular Prisma schema (`prisma/schema.prisma` or `prisma/models/`) and migrations.

## Financial & Ledger Model

- **Currency precision:** All monetary values are stored as integer **santim** (`ETB * 100`). Example: `200 ETB = 20000` santim. Never use floating-point numbers for money.
- **Append-only ledger:** `ledger_entries` is immutable. Rows are never updated or deleted.
- **Entry types:**
  - `BRAND_DEPOSIT` (+): Automated gateway deposit (e.g. JamiDev checkout) funding a campaign.
  - `BRAND_CREDIT` (- / +): Brand Wallet credit debited toward a campaign (`-`) or restored/credited (`+`) from excess payment, rejection, or closed-campaign leftover rollover.
  - `CREATOR_EARNING` (+): Settled earnings credited to a creator at campaign close.
  - `PLATFORM_FEE` (+): Configured `platformFeePercent` (`0%`, `5%`, or `10%`) of settled creator payouts credited to platform revenue when greater than zero.
  - `BRAND_REFUND` (-): Unspent campaign budget at close (immediately rolled into Brand Credit via `BrandWalletTransaction`).
- **Available Balance:** Creator balance is computed from `SUM(amountSantim)` for a user's `CREATOR_EARNING` entries (`/wallet` is currently read-only pending automated payout provider integration). Brand Credit balance is computed from `SUM(amountSantim)` of `BrandWalletTransaction` rows (`CREDIT_FROM_CAMPAIGN`, `AUTO_CREDIT_14D`, `DEBIT_TO_CAMPAIGN`).

## Auth & Security Model

- Sessions are stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies signed with `jose` (HS256/EdDSA).
- Email registration hashes passwords with Argon2/bcrypt and requires email verification.
- Brand registration creates a `BRAND` user, a `Brand` workspace, and an `OWNER` membership in one transaction. Telegram Login is creator-only; admin accounts are provisioned separately.
- Telegram Login verifies the HMAC-SHA256 payload using `TELEGRAM_BOT_TOKEN`.
- Admin routes (`/admin/**` and `/api/admin/**`) require `role === 'ADMIN'` and verified TOTP 2FA session claim.
- Brand routes require `role === 'BRAND'`; every brand campaign query and mutation must additionally verify the user's `BrandMembership` for the campaign's `brandId`.
- OAuth access and refresh tokens in `social_accounts` are encrypted at rest with AES-256-GCM using `TOKEN_ENCRYPTION_KEY`.
- Unique constraint on `(platform, platformUserId)` in `social_accounts` prevents one social account from being linked to multiple KlipET users.

## Background Jobs (`pg-boss`)

- `telegram-campaign-broadcast`: Throttled to <= 25 messages/sec to stay below Telegram's 30/sec limit; logs each send in `telegram_deliveries` and marks blocked chats inactive.
- `campaign-settlement-sweep`: Cron every 15 minutes checking `LIVE` campaigns where `NOW() >= endsAt`; moves them to `SETTLING` and enqueues `settle-campaign`.
- `settle-campaign`: Pulls final OAuth views and Ethiopia audience share for all `APPROVED` submissions, computes payouts with post/creator/budget caps, and commits ledger entries atomically.
- `oauth-token-refresh`: Periodically refreshes expiring OAuth tokens so settlement pulls do not fail.

## Invariants

1. Request handlers never run bulk Telegram sends or multi-post API settlement loops — those belong in `worker/` via `pg-boss`.
2. Balances are never stored as editable columns; `ledger_entries` is the single source of truth.
3. Creators see `0 ETB` earned for `PENDING_REVIEW` and `REJECTED` submissions; earnings credit only at campaign settlement.
4. Creator clip submission has no payout-method gate; `/wallet` is read-only until automated payout providers (Jami/Chapa/Telebirr) are wired up.
5. Every clip submission must belong to an active OAuth-linked `social_account` owned by the submitting creator.
6. Every `PREPAID` brand campaign must have a recorded `rightsConfirmedAt` timestamp and 100% verified funding (`BRAND_DEPOSIT` + `BRAND_CREDIT` reservations `>= budgetSantim`, supporting split funding) before entering admin review (`SUBMITTED`) or moving to `LIVE`. `UNFUNDED` ("Community · Just for Love") campaigns require `rightsConfirmedAt` plus an active Brand Partner Pass credit consumed on submit, and never write `0`-santim financial ledger entries, referral bonuses, or checkout/refund records.
7. A brand user can access campaigns only through an active membership in the owning `Brand`; never trust a submitted `brandId` without checking membership.
8. Brand-submitted `PREPAID` campaigns follow Fund-First → Admin Review → Live: JamiDev checkout pays any remaining unfunded balance (`budgetSantim - creditAppliedSantim`) on `DRAFT`, auto-submits to `SUBMITTED` (crediting any excess to Brand Wallet), and admin rejection (`REJECTED`) automatically restores both `BRAND_CREDIT` and `BRAND_DEPOSIT` to Brand Credit. Unspent budget at close rolls into Brand Credit immediately.
