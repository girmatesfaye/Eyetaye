Read `context/architecture-context.md` and `context/project-overview.md` before starting.

Build the Admin Telebirr Withdrawal Queue for fulfilling on-demand creator payouts and the weekly ledger reconciliation export.

## Implementation

1. **Admin Withdrawal APIs (`app/api/admin/withdrawals/`):**
   - `GET /api/admin/withdrawals?status=PENDING` — Lists withdrawal requests with creator name, Telebirr phone, amount in ETB, and request timestamp.
   - `POST /api/admin/withdrawals/[id]/mark-paid` — Requires `providerRef` (Telebirr transaction ID). Updates `WithdrawalRequest` to `PAID`, records `processedById` and `processedAt`, and sends a Telegram confirmation with the Telebirr reference to the creator.
   - `POST /api/admin/withdrawals/[id]/mark-failed` — Requires `failureReason`. Inside a `prisma.$transaction`: marks request `FAILED` AND inserts a `PAYOUT_REVERSAL` (`+amountSantim`) entry into `ledger_entries` so the creator's funds are immediately restored. Notifies creator on Telegram.
2. **Reconciliation Export (`GET /api/admin/reconciliation/export`):**
   - Exports a date-filtered CSV of all `ledger_entries` grouped by type (`BRAND_DEPOSIT`, `CREATOR_EARNING`, `PLATFORM_FEE`, `BRAND_REFUND`, `PAYOUT_DEBIT`, `PAYOUT_REVERSAL`) plus net bank/Telebirr totals for weekly manual accounting.
3. **Admin UI (`/admin/withdrawals`):**
   - Queue table with one-click copy for Telebirr phone number and amount, "Mark Paid" modal (Telebirr ref input), and "Mark Failed" modal (reason input).
   - Export Reconciliation CSV button.

## Check When Done

- Marking a withdrawal `PAID` requires a Telebirr `providerRef` and cannot be repeated on an already-processed request.
- Marking a withdrawal `FAILED` atomically credits back the exact amount via `PAYOUT_REVERSAL`.
- CSV export balances match `SUM(ledger_entries)` in PostgreSQL.
- `npm run build` passes.
