Read `context/project-overview.md` and `context/architecture-context.md` before starting.

Build the Admin Campaign CRUD, bank deposit verification, copyright confirmation, and campaign publishing flow.

## Implementation

1. **Admin API Routes (`app/api/admin/campaigns/`):**
   - `GET /api/admin/campaigns` — List all campaigns with submission counts, spent santim, and status.
   - `POST /api/admin/campaigns` — Create campaign in `DRAFT` status with all 4 types (`CLIPPING`, `MUSIC`, `LOGO`, `UGC`), one English `brief`, campaign content `languages`, `cpmSantim`, optional `flatFeeSantim`, `budgetSantim`, `minViews`, `capPerPostSantim`, `capPerCreatorSantim`, `minEtSharePct`, `maxSubsPerDay`, `endsAt`, auto-generated unique `depositRefCode` and `publicReportToken`.
   - `PATCH /api/admin/campaigns/[id]` — Edit campaign fields while `DRAFT` (or update `endsAt`/`isFeatured` while `LIVE`).
   - `POST /api/admin/campaigns/[id]/verify-deposit` — Records confirmed bank transfer and writes a `BRAND_DEPOSIT` row to `ledger_entries` inside a transaction (idempotent: cannot deposit twice for same ref).
   - `POST /api/admin/campaigns/[id]/publish` — Enforces invariants: must have `rightsConfirmedAt != null` and verified `BRAND_DEPOSIT`. Transitions `DRAFT` -> `LIVE` and enqueues `telegram-campaign-broadcast`.
2. **Admin UI (`/admin/campaigns`):**
   - Campaign table with status badges (`DRAFT`, `LIVE`, `SETTLING`, `CLOSED`), remaining budget, and quick copy button for `publicReportToken` link.
   - Create/Edit campaign form with clear ETB-to-santim conversion and copyright confirmation checkbox.

## Check When Done

- Publishing a campaign without a verified `BRAND_DEPOSIT` or copyright confirmation is rejected (`400`).
- Verifying a deposit creates an immutable `BRAND_DEPOSIT` entry in `ledger_entries`.
- Publishing `LIVE` enqueues the Telegram broadcast job.
- `npm run build` passes.
