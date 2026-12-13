# Feature Spec 22: Brand Wallet Top-Ups & One-Pass Campaign Launch

Read `context/project-overview.md`, `context/architecture-context.md`, `context/ui-context.md`, `context/code-standards.md`, `context/ai-workflow-rules.md`, and `context/progress-tracker.md` before implementation.

## Goal

Let a brand complete a campaign, review a creator preview and total budget, and add funds without waiting for a separate campaign approval. The campaign stays saved if the brand needs to add funds. Admins see the campaign content and funding evidence together, can request either content changes or payment clarification, and can approve and launch when both are ready.

## Product Flow

1. Brand completes campaign details and confirms it has rights to use the supplied materials.
2. Final review shows the complete campaign summary, creator preview, budget, available Brand Credit, and the amount still needed.
3. If funds are short, available Brand Credit automatically reduces the bank transfer amount. The brand creates a campaign-linked top-up request on Review & Fund, sees the bank reference and instructions there, and submits the transaction ID (optional receipt) with the campaign for admin review without leaving the page. The campaign remains a draft until that final submission.
4. An unverified top-up is never spendable. Once verified, it becomes reusable Brand Credit. If linked to a submitted campaign, the admin can verify the top-up and approve/launch that campaign in the same transaction when all readiness checks pass.
5. Admins can inspect the complete campaign, request content changes, request payment clarification, reject a proof, or approve and launch. A content change request does not require the brand to send funds again.
6. Campaigns remain unavailable to creators until launched. Full campaign funding, brand rights confirmation, acceptable campaign details, and a future end date are required before launch.
7. If an admin rejects a campaign before launch, any reserved Brand Credit returns to the wallet. Verified top-up funds that were not reserved stay available as Brand Credit, and brands can request a cash refund through the existing audited withdrawal workflow.

## Financial Invariants

- All money is integer santim; the bank top-up's confirmed amount must match the submitted top-up amount.
- Each bank transaction ID is unique across wallet top-ups and legacy campaign transfer proofs.
- The wallet balance is derived from immutable `BrandWalletTransaction` rows. A pending top-up does not affect it.
- Verifying a top-up, recording its wallet credit, and any campaign allocation/launch are one idempotent database transaction.
- A campaign funded from Brand Credit receives an immutable campaign-level `BRAND_CREDIT` ledger entry only when its budget is allocated. Ledger rows are never updated or deleted.
- Budget and payout terms cannot change while funds are reserved or after funding; content-only changes may be made when campaign state permits.
- Existing campaign-level `BRAND_DEPOSIT`, Brand Credit, Jami checkout, refund, and settlement records remain valid.

## Compatibility & Rollout

- `TRUSTED_MANUAL_TRANSFER_ENABLED=0` keeps the existing campaign-specific manual transfer flow available.
- When enabled, wallet top-ups are available and the campaign proof UI is not blocked by a prior `APPROVED` state.
- Admins can finish reviewing proofs submitted before the setting is turned off.
- Existing `APPROVED` campaigns waiting for a campaign-specific deposit keep their current route to funding and launch.
- Existing `CHANGES_REQUESTED`, `REJECTED`, `LIVE`, `SETTLING`, and `CLOSED` campaign states are not reinterpreted or reset.
- Existing unspent-campaign-credit and cash-refund behavior remains unchanged; the pre-launch cancellation case is added explicitly.

## Implementation

1. Add an auditable wallet top-up request and link it to a brand and optionally a campaign. Keep pending proof separate from spendable wallet transactions. Preserve global transaction-ID uniqueness across both new top-ups and legacy proofs.
2. Add brand APIs to create a top-up request, submit/update its transaction ID and optional receipt, and list pending top-ups with wallet balance.
3. Add an admin review API and queue showing top-up proof alongside linked campaign content. Support verification method, clarification, rejection, and a combined verify/approve/launch action.
4. Add an inline final review/funding step to the brand campaign builder. Keep draft creation, linked transfer reference, bank instructions, proof entry, and the final campaign/payment submission on the same step; show the exact shortfall and confirm submission in place.
5. Extend Brand Credit funding to support verified wallet top-ups. Reserve funds atomically, restore reserved Brand Credit on pre-launch rejection, and prevent edits to funded campaign price/budget fields.
6. Keep publication behind current rights, funding, campaign validation, and end-date guards. Send creator alerts only after the campaign is live and only once.
7. Update Feature Specs 09, 17, and 18, the system-setting description, architecture invariants, project overview, and progress tracker to match this workflow.

## Check When Done

- A draft survives an insufficient-balance handoff and returns to its review step without losing campaign fields.
- An unverified top-up cannot increase available Brand Credit, fund a campaign, or publish it.
- Verified top-ups are unique, auditable, idempotent, and cannot be double-spent.
- Admins can review campaign content and its linked payment proof on one page; clarification does not duplicate funding.
- Campaigns are not discoverable until funding and launch checks pass.
- Pre-launch rejection restores reserved Brand Credit once and exposes the existing cash-refund path.
- Feature toggle off preserves legacy campaign deposits; existing in-flight top-up proofs remain reviewable.
- Existing Brand Credit, Jami checkout, campaign settlement, wallet withdrawal, and refund flows remain valid.
- Prisma validation, TypeScript, focused lint, and production compilation pass.
