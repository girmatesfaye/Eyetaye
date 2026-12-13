Read `context/project-overview.md`, `context/architecture-context.md`, and `context/ui-context.md` before starting.

Build an authenticated brand workspace for account registration, campaign draft creation, campaign review/funding status, performance reporting, and settlement visibility. This feature follows the shared data model and authentication foundations and complements admin review in Feature 09 and public reporting in Feature 16.

## Product Rules

- Brand registration uses email and password and creates a `BRAND` user, one `Brand`, and an `OWNER` `BrandMembership` atomically.
- The initial release creates one owner per workspace. Team invitations and membership administration are out of scope.
- A verified brand account can create and edit its own campaign drafts. The server derives `brandId` from the authenticated user's membership; clients cannot choose or change ownership.
- Brand campaign funding supports reusable Brand Credit. New external bank top-ups remain pending until an admin verifies them; campaigns can be saved and submitted while funding is arranged.
- Admins see campaign content and linked funding evidence together. Content changes and payment clarification are separate actions; content changes do not require another transfer. Brands cannot approve, publish, or write directly to the ledger.
- Keep `Campaign.status` for campaign/funding delivery lifecycle and `Campaign.reviewStatus` for brand submission/admin review lifecycle.
- Preserve the tokenized public report from Feature 16 as an optional sharing path. Authenticated workspace pages and APIs must still enforce brand membership.

## Implementation

1. **Brand API (`app/api/brand/`):**
   - `GET /api/brand/campaigns` — List campaigns for brands where the current user has membership; include review status, campaign status, verified funding amount, spent amount, and submission count.
   - `POST /api/brand/campaigns` — Create a campaign owned by a server-resolved brand in `DRAFT`/`DRAFT` state. Validate campaign fields, generate a unique deposit reference and public report token, and never accept `brandId` from the request as authority.
   - `GET /api/brand/campaigns/[id]` — Return campaign details, review note, deposit/funding state from ledger entries, performance aggregates, and public report link only after verifying membership for the owning brand.
   - `PATCH /api/brand/campaigns/[id]` — Edit only while `Campaign.status === DRAFT` and review status is `DRAFT` or `CHANGES_REQUESTED`; reject edits after submission, approval, rejection, or publication.
   - `POST /api/brand/campaigns/[id]/submit` — Validate required campaign fields and rights confirmation, then set `reviewStatus = SUBMITTED`. Keep `Campaign.status = DRAFT` until the admin approves and publishes it.
   - Add wallet top-up request and proof APIs. Pending top-ups are excluded from available Brand Credit; verified top-ups create immutable wallet transactions.
   - Derive all financial totals from immutable ledger entries and campaign/submission records; never add an editable brand balance field.
2. **Brand UI (`/brand`):**
   - Workspace overview with campaign counts by review/campaign status and aggregate verified views/spend.
   - Campaign list with title, type, review status, live/closed status, funding, verified views, spend, and end date.
   - Create/edit/final-review campaign flow for all four campaign types, including brief, assets URL, content languages/categories, ETB pricing inputs converted to integer santim, budget, campaign limits, end date, creator preview, wallet balance, top-up shortfall, and an explicit rights/ownership attestation.
   - Campaign detail with the brand-visible review explanation, legacy campaign bank instructions, top-up and funding state, performance metrics, settlement breakdown, and link to the public report.
- Show clear states for draft, submitted for review, funding proof pending, changes requested, rejected, approved, live, settling, and closed. Rejected campaigns are read-only; a brand can create a new draft instead.
3. **Authorization and privacy:**
   - Require a `BRAND` session and active BrandMembership for every route and every campaign operation.
   - Query by both campaign ID and an authorized membership's brand ID; return `404` for another brand's campaign to avoid exposing its existence.
   - Exclude creator email, Telegram ID, Telebirr phone, internal admin notes, and private moderation details from brand responses. Return only the explicitly brand-visible campaign review explanation.
   - Keep admin review and deposit-verification mutations exclusively in `/api/admin/**` as specified by Feature 09.

## Check When Done

- Brand signup atomically creates the user, workspace, and owner membership.
- A brand user cannot view or mutate another brand's campaign, even by replacing a campaign ID in the URL or body.
- Campaign creation always assigns the authenticated user's workspace and ignores/rejects a forged `brandId`.
- Brands can submit campaign details before funding verification, add funds without losing a draft, and spend only verified Brand Credit; they cannot publish or verify top-ups.
- Brand funding and settlement figures match the ledger; no balance is stored on the Brand model.
- Brand responses expose no creator private data or admin-only notes.
- `npm run build` passes.
