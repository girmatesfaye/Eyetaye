Read `context/architecture-context.md` and `context/ui-context.md` before starting.

Build the Creator Wallet dashboard and the on-demand Telebirr withdrawal request flow (minimum 200 ETB).

## Implementation

1. **Ledger Balance Service (`lib/ledger/balance.ts`):**
   - Computes from `ledger_entries` for a given `userId`:
     - `availableSantim`: `SUM(CREATOR_EARNING + PAYOUT_REVERSAL - abs(PAYOUT_DEBIT))`
     - `totalEarnedSantim`: `SUM(CREATOR_EARNING)`
     - `totalPaidSantim`: `SUM(WithdrawalRequest where status = 'PAID')`
     - `pendingWithdrawalSantim`: `SUM(WithdrawalRequest where status = 'PENDING')`
2. **API Routes (`app/api/wallet/`):**
   - `GET /api/wallet` — Returns computed balances, recent `ledger_entries`, and `withdrawal_requests` history.
   - `POST /api/wallet/withdraw` — Accepts `{ amountSantim }`:
     - Validates `amountSantim >= 20000` (200 ETB minimum) and integer.
     - Validates creator is not banned and has `telebirrPhone` configured.
     - Inside a serializable / row-locked `prisma.$transaction`:
       - Re-computes `availableSantim` and rejects (`400`) if `amountSantim > availableSantim`.
       - Creates `WithdrawalRequest` (`status: 'PENDING'`, snapshots `telebirrPhone`).
       - Immediately inserts `LedgerEntry` (`entryType: 'PAYOUT_DEBIT'`, `amountSantim: -amountSantim`, `withdrawalId`).
3. **Creator Wallet UI (`/wallet`):**
   - Top balance cards: **Available Balance**, **Pending Withdrawals**, **Total Paid** (formatted in ETB / ብር with `tabular-nums`).
   - **Withdraw to Telebirr** button (disabled with clear message if Available Balance < 200 ETB or Telebirr phone not set).
   - Withdrawal request dialog + chronological history of earnings and withdrawal statuses (`Pending`, `Paid` with Telebirr ref, `Failed`).

4. **Shareable Creator Payout Card (Organic Growth Loop):**
   - For every `WithdrawalRequest` with `status === 'PAID'`, render a **"Share Payout Card"** button.
   - Opens a clean, screenshot-ready & downloadable (`html-to-image` or Canvas API, 9:16 vertical or 1:1 square) branded card in KlipET's Sage & Pine theme showing:
     - KlipET (ክሊፕ ኢት) logo & verified badge
     - Payout amount in ETB / ብር (e.g., `"Cashed out 1,200 ETB via Telebirr"`)
     - Date paid and optional creator public handle (never display `telebirrPhone`, email, or private IDs)
   - Include a one-tap **Download PNG** and Web Share API (`navigator.share`) button for TikTok, Instagram Stories, and Telegram.

## Check When Done

- Requests below `20000` santim (200 ETB) are rejected on both client and server.
- Concurrent withdrawal requests cannot overdraw a creator's balance.
- Creating a withdrawal immediately reduces Available Balance via `PAYOUT_DEBIT`.
- Paid withdrawals generate a clean, PII-free shareable Payout Card PNG.
- `npm run build` passes.
