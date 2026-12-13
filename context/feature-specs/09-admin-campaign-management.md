Read `context/project-overview.md` and `context/architecture-context.md` before starting.

Build the admin review and campaign operations flow for brand-submitted campaigns, including campaign-content review, funding verification, rights confirmation, and publishing. Brand owners create and edit their own campaigns in Feature 17. The brand can arrange funding before admin approval; admins review the campaign and linked funding evidence together.

## Implementation

1. **Admin API Routes (`app/api/admin/campaigns/`):**
   - `GET /api/admin/campaigns` — List all campaigns with owning brand, submission counts, spent santim, and status.
   - `POST /api/admin/campaigns` — Create a campaign on behalf of an existing brand, associated by `brandId`; normal self-service draft creation is handled by Feature 17.
   - `PATCH /api/admin/campaigns/[id]` — Edit campaign fields while `DRAFT` (or update `endsAt`/`isFeatured` while `LIVE`).
   - Add a review action for a brand-submitted draft to record `APPROVED`, `CHANGES_REQUESTED`, or `REJECTED`, with a brand-visible explanation. Review the campaign content and payment proof in one campaign view. `CHANGES_REQUESTED` campaigns can be edited and resubmitted without paying again; `REJECTED` remains terminal.
   - `POST /api/admin/campaigns/[id]/verify-deposit` — Retains legacy campaign-specific deposit verification and writes a `BRAND_DEPOSIT` row to `ledger_entries` inside a transaction (idempotent: cannot deposit twice for same ref).
   - Add admin wallet top-up verification. A pending top-up becomes spendable Brand Credit only after verification; when linked campaign content is ready and the full budget is available, support a single verified-funding/approve/publish action.
   - `POST /api/admin/campaigns/[id]/publish` — Enforces invariants: must have `rightsConfirmedAt != null` and verified `BRAND_DEPOSIT`. Transitions `DRAFT` -> `LIVE` and enqueues `telegram-campaign-broadcast`.
2. **Admin UI (`/admin/campaigns`):**
   - Campaign table with status badges (`DRAFT`, `LIVE`, `SETTLING`, `CLOSED`), remaining budget, and quick copy button for `publicReportToken` link.
   - Create/Edit campaign form with clear ETB-to-santim conversion and copyright confirmation checkbox.

## Check When Done

- Admin review shows the owning brand and campaign submitter.
- Brand-visible review explanations contain no private internal admin notes.
- Publishing a campaign without admin approval, full verified campaign funding from a legacy `BRAND_DEPOSIT` or allocated Brand Credit, or brand rights confirmation is rejected (`400`).
- Verifying a deposit creates an immutable `BRAND_DEPOSIT` entry in `ledger_entries`.
- Publishing `LIVE` enqueues the Telegram broadcast job.
- `npm run build` passes.
