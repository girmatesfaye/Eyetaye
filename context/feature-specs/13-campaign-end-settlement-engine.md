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
   - Compute `platformFeeSantim = Math.floor((totalCreatorPayoutSantim * platformFeePercent) / 100)` using the campaign's immutable `platformFeePercent` snapshot (`0%`, `5%`, or `10%` of settled creator payouts, included within `campaign.budgetSantim`).
   - Compute `brandRefundSantim = Math.max(0, campaign.budgetSantim - totalCreatorPayoutSantim - platformFeeSantim)` with `maxCreatorSpendSantim = Math.floor((budgetSantim * 100) / (100 + platformFeePercent))` (preserving `floor(budgetSantim * 10 / 11)` at `10%` and full budget at `0%`; see `lib/ledger/settlement.ts` and Feature Spec 19).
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
