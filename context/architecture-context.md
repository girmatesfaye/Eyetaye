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
  - `BRAND_DEPOSIT` (+): Verified bank deposit funding a campaign.
  - `CREATOR_EARNING` (+): Settled earnings credited to a creator at campaign close.
  - `PLATFORM_FEE` (+): Configured `platformFeePercent` (`0%`, `5%`, or `10%`) of settled creator payouts credited to platform revenue when greater than zero.
  - `BRAND_REFUND` (-): Unspent campaign budget returned to the brand at close.
  - `PAYOUT_DEBIT` (-): Immediate balance lock when a creator requests a withdrawal (`>= 20000` santim).
  - `PAYOUT_REVERSAL` (+): Automatic refund to creator balance if an admin marks a withdrawal `FAILED`.
- **Available Balance:** Always computed from `SUM(amountSantim)` for a user's `CREATOR_EARNING`, `PAYOUT_DEBIT`, and `PAYOUT_REVERSAL` entries inside a serializable or row-locked transaction before allowing a withdrawal.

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
4. Every withdrawal request must be `>= 20000` santim (200 ETB) and must atomically verify and debit available balance.
5. Every clip submission must belong to an active OAuth-linked `social_account` owned by the submitting creator.
6. Every brand campaign must have a recorded `rightsConfirmedAt` timestamp and verified `BRAND_DEPOSIT` before moving to `LIVE`.
7. A brand user can access campaigns only through an active membership in the owning `Brand`; never trust a submitted `brandId` without checking membership.
8. Brand-submitted campaigns remain unavailable to creators until an admin approves the campaign and its full funding is verified, with the rights attestation and future end-date checks satisfied. New wallet top-ups are not spendable before verification; verified campaign budgets are reserved atomically from immutable wallet transactions.
