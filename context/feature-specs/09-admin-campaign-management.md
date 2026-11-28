Read `context/project-overview.md` and `context/architecture-context.md` before starting.

Build the admin review and campaign operations flow for brand-submitted campaigns, including bank deposit verification, copyright confirmation, and publishing. Brand owners create and edit their own drafts in Feature 17.

## Implementation

1. **Admin API Routes (`app/api/admin/campaigns/`):**
   - `GET /api/admin/campaigns` — List all campaigns with owning brand, submission counts, spent santim, and status.
   - `POST /api/admin/campaigns` — Create a campaign on behalf of an existing brand, associated by `brandId`; normal self-service draft creation is handled by Feature 17.
   - `PATCH /api/admin/campaigns/[id]` — Edit campaign fields while `DRAFT` (or update `endsAt`/`isFeatured` while `LIVE`).
   - Add a review action for a brand-submitted draft to record `APPROVED`, `CHANGES_REQUESTED`, or `REJECTED`, with a brand-visible explanation. `CHANGES_REQUESTED` drafts can be edited and resubmitted; `REJECTED` is terminal.
   - `POST /api/admin/campaigns/[id]/verify-deposit` — Records confirmed bank transfer and writes a `BRAND_DEPOSIT` row to `ledger_entries` inside a transaction (idempotent: cannot deposit twice for same ref).
   - `POST /api/admin/campaigns/[id]/publish` — Enforces invariants: must have `rightsConfirmedAt != null` and verified `BRAND_DEPOSIT`. Transitions `DRAFT` -> `LIVE` and enqueues `telegram-campaign-broadcast`.
2. **Admin UI (`/admin/campaigns`):**
   - Campaign table with status badges (`DRAFT`, `LIVE`, `SETTLING`, `CLOSED`), remaining budget, and quick copy button for `publicReportToken` link.
   - Create/Edit campaign form with clear ETB-to-santim conversion and copyright confirmation checkbox.

## Check When Done

- Admin review shows the owning brand and campaign submitter.
- Brand-visible review explanations contain no private internal admin notes.
- Publishing a campaign without admin approval, a verified `BRAND_DEPOSIT`, or copyright confirmation is rejected (`400`).
- Verifying a deposit creates an immutable `BRAND_DEPOSIT` entry in `ledger_entries`.
- Publishing `LIVE` enqueues the Telegram broadcast job.
- `npm run build` passes.
