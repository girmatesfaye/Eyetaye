Read `context/architecture-context.md` before starting.

Build the campaign-end settlement engine that pulls final OAuth views, enforces all Clipster-parity caps and Ethiopia audience thresholds, and writes atomic ledger entries.

## Implementation

1. **Settlement Math (`lib/ledger/settlement.ts` — pure unit-testable function):**
   - For each `APPROVED` submission (ordered by `approvedAt` ascending so early quality clips are prioritized if budget is tight):
     - `countableViews = Math.max(0, finalViews - baselineViews)`
     - If `countableViews < campaign.minViews` -> `0` santim.
     - If `campaign.minEtSharePct > 0` and `(etSharePct ?? 0) < campaign.minEtSharePct` -> `0` santim.
     - `raw = campaign.flatFeeSantim + Math.floor((countableViews / 1000) * campaign.cpmSantim)`
     - Clamp `raw` by `campaign.capPerPostSantim` (if set).
     - Clamp by remaining `campaign.capPerCreatorSantim` for that `userId` in this campaign.
     - Clamp by remaining `campaign.budgetSantim - totalAllocated`.
   - Compute `platformFeeSantim = Math.floor(totalSpentSantim * 0.10)` (10% of spent budget only).
   - Compute `brandRefundSantim = Math.max(0, campaign.budgetSantim - totalSpentSantim - platformFeeSantim)` (ensure fee structure matches whether 10% is inclusive of or on top of creator spend — default: brand deposits `budgetSantim`, max creator spend is `Math.floor(budgetSantim / 1.10)` or `90%` of spent budget; document exact formula in `lib/ledger/settlement.ts` and keep it consistent on the brand report).
2. **Worker Jobs (`worker/jobs/settlement.ts`):**
   - `campaign-settlement-sweep` (cron every 15 min): Finds `LIVE` campaigns with `endsAt <= NOW()`, sets status to `SETTLING`, enqueues `settle-campaign`.
   - `settle-campaign`: Refreshes expired OAuth tokens if needed, fetches final stats for all `APPROVED` submissions, runs settlement math, and in a single `prisma.$transaction`:
     - Updates each submission (`finalViews`, `etSharePct`, `payoutSantim`, `status = 'SETTLED'`).
     - Inserts `CREATOR_EARNING` ledger entries for all payouts > 0.
     - Inserts `PLATFORM_FEE` and (if > 0) `BRAND_REFUND` ledger entries.
     - Updates campaign `spentSantim` and `status = 'CLOSED'`.
   - Sends Telegram settlement notices to earning creators.
3. **Admin Manual Close (`POST /api/admin/campaigns/[id]/close`):**
   - Allows admin to close a `LIVE` campaign early and enqueue `settle-campaign`.

## Check When Done

- Pure settlement unit tests pass for: below `minViews`, below `minEtSharePct`, hybrid `flatFee + CPM`, `capPerPost`, `capPerCreator`, partial budget exhaustion, and 100% unspent refund.
- Ledger transaction is strictly atomic and idempotent (cannot settle a `CLOSED` campaign twice).
- `npm run build` passes.
