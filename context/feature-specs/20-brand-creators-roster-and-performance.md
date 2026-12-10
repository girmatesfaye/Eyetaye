Read `context/project-overview.md`, `context/architecture-context.md`, `context/code-standards.md`, and `context/ui-context.md` before implementation. Also review Feature 10 (creator discovery), Feature 11 (submissions), Feature 17 (brand workspace), and Feature 18 (brand wallet/refunds).

## Goal

Add an authenticated **Creators** page to the brand workspace that lists creators who have submitted at least one clip to one of the brand's campaigns. Let a brand understand which creators participate and how their submitted content performs, without turning this page into a creator marketplace.

The roster is derived from existing campaign and submission records. The initial release requires no new database model and does not change campaign funding, moderation, settlement, or creator discovery flows.

## Product Rules

- A creator appears in a brand's roster only if they have at least one `Submission` on a campaign owned by a `Brand` for which the signed-in user has an active `BrandMembership`.
- Scope every aggregation to authorized `brandId` values resolved server-side from the user's membership. Never accept a brand ID from query parameters or request bodies as authorization.
- A creator may be included once per brand, even if they submitted to multiple campaigns or submitted multiple clips to one campaign.
- The page represents creators who have participated; it is not a directory of all creators on the platform. Do not add creator search, creator invitations, campaign applications, or direct outreach in this feature.
- Count submissions in every status for participation totals. Count `APPROVED` and `SETTLED` submissions as approved work. Count verified views only for `APPROVED` or `SETTLED` submissions, as `max(0, finalViews - baselineViews)` per submission. Pending and rejected submissions contribute zero verified views.
- Do not show creator payouts, Telebirr details, email, Telegram identifiers, OAuth tokens, or private creator account data. Never expose admin-only notes or moderation internals.
- Creator identity is limited to the public-facing name/username already used by the product and social platform handles attached to their submissions. Link only to a validated public profile URL when one is already available; do not infer or fabricate links from untrusted handle strings.
- An empty state must explain that creators will appear after they submit clips to the brand's campaigns and link to the brand's campaigns page.
- All displayed counts and views are derived from persisted records, not client-side estimates. This page is analytics/roster only; it performs no mutations.

## Existing Data And Reuse

- Resolve brand ownership through `BrandMembership` and `Campaign.brandId`.
- Aggregate `Submission` records by `userId`, using `campaignId`, `status`, `platform`, `baselineViews`, `finalViews`, and `submittedAt`.
- Select only the creator identity fields required by the UI from `User` and `SocialAccount`. Do not reuse the full creator profile response because it contains private account fields.
- Reuse or extract the active-creator and verified-view definitions in `lib/brand/campaigns-math.ts` (`computeBrandSubmissionMetrics`) so campaign overview/detail and the brand-wide roster cannot drift in their meaning of “active creator” or “verified views.”
- Current schema already has `Submission` indexes on `[userId, status]` and `[campaignId, status]`, plus `Campaign` indexes on `[brandId, status]`; do not add a migration unless measured query plans show a real need.

## Implementation

1. **Brand data service (`lib/brand/creators.ts`):**
   - Add `listBrandCreators(userId, filters)` as a server-only service. Resolve authorized brand IDs with the existing brand membership helper; return an empty result if the user has no memberships, consistent with `listBrandCampaigns`.
   - Query submissions belonging to campaigns with `brandId` in the authorized IDs. Group in a database query where practical; otherwise select only the fields needed and aggregate in a bounded server-side operation. Do not fetch complete creator records or submissions unnecessarily.
   - Return one row per creator with: stable internal creator ID for rendering only, safe display name/username, verified public social handles/platforms used for the brand's submissions, total submissions, approved/settled submission count, distinct participating campaign count, verified views, and latest submission timestamp.
   - Use deterministic sorting: verified views descending by default, then latest activity descending, then stable creator ID. If there are no verified views, recently active creators still sort predictably.
   - Support optional filters for campaign, platform, and status only if they can be applied without changing the aggregate definitions. Validate all query parameters with Zod, cap page size, and use stable pagination if the roster can grow. Keep the first UI simple: optional campaign/platform filters and sort controls; do not add free-text creator search in v1.
   - Keep query results scoped to the user's authorized brands even when a campaign filter is supplied. Invalid or unauthorized campaign filters must not reveal that a campaign exists.
2. **Brand API (`app/api/brand/creators/route.ts`):**
   - `GET /api/brand/creators` requires `requireBrandApi()` and returns the roster plus aggregate summary counts needed by the page.
   - Use the existing brand API error handling and `Cache-Control: private, no-store` response header.
   - Return only the explicit roster DTO. Do not serialize Prisma objects directly, and do not include creator payouts or private profile fields.
   - Validate filters and pagination. Reject malformed values with the existing request-validation response pattern.
3. **Brand page (`app/brand/creators/page.tsx`):**
   - Require a `BRAND` session using the current brand page conventions and load roster data through the service.
   - Add **Creators** to the desktop and mobile brand navigation in `components/layout/brand-shell.tsx`, with active-route state for `/brand/creators`.
   - Page heading and short copy should make the scope explicit: this is the list of creators who have posted for the brand, with their verified results.
   - Show a compact summary (unique creators, total submissions, verified views) followed by a responsive, scannable list/table. Each creator row includes identity/handle, platform(s), participating campaign count, submissions, approved work, verified views, and last activity.
   - Provide links to the existing public creator profile only when an established safe profile route and resolvable public handle exist. Provide campaign links for relevant participation when feasible; do not expose campaign data outside the current brand.
   - Include loading/error/empty states, keyboard-accessible controls, and mobile behavior appropriate for the existing brand shell. Use existing theme tokens and shared UI conventions.
   - If inline expansion or a detail view is added, show only submissions belonging to the current brand's campaigns and the allowed fields above. Prefer the compact roster for the MVP.
4. **No write workflows:**
   - Do not add invite, message, favorite, block, or manual creator-management actions.
   - Do not mutate creator profiles or submission statuses from this feature. Moderation remains in the existing submission/admin workflows.

## Privacy And Authorization

- Require a valid `BRAND` session for both page and API.
- Scope all data through `BrandMembership -> Campaign.brandId -> Submission`; campaign filters must be checked against authorized brand IDs.
- Return `404` or an empty filtered result for out-of-scope campaign IDs without disclosing their ownership or existence, consistent with nearby brand endpoints.
- Select explicit fields only. Exclude email, password hash, Telebirr phone, Telegram chat ID/username, OAuth credentials, referral data, TOTP fields, ban state, admin notes, and ledger-level creator payout amounts.
- Treat creator display names, usernames, handles, and profile URLs as untrusted display data: escape via React rendering and validate link protocols/hosts before making them clickable.
- Responses must be private and non-cacheable by shared caches (`Cache-Control: private, no-store`).

## Tests

- Unit test creator aggregation: multiple submissions by one creator produce one creator row; distinct campaign count is correct; duplicate platforms/handles are de-duplicated; sorting is deterministic.
- Unit test metrics: pending/rejected submissions contribute participation but zero verified views; approved/settled views use non-negative `finalViews - baselineViews`; null view values count as zero.
- Test that creators with submissions only on another brand's campaigns are absent from this brand's results.
- Test brand API authentication and malformed filters/pagination using existing route-test patterns where available.
- Test response DTO excludes email, Telebirr, Telegram, token, admin-note, and payout properties.
- Test empty brand/no submissions behavior and campaign/platform filters.
- Run focused tests, `npm run lint`, `npx tsc --noEmit`, and `npm run build`.

## Check When Done

- The brand navigation exposes `/brand/creators` on desktop and mobile, and the route is protected by brand authentication.
- A brand sees one row per creator who has submitted to its campaigns, with accurate campaign/submission counts and verified views.
- Another brand's campaigns and creators cannot appear through aggregation or crafted filters.
- Pending/rejected submissions never inflate verified views; no payout or private creator data is returned.
- Empty state directs brands to their campaigns.
- Existing creator submission, campaign moderation, settlement, and brand wallet behavior remains unchanged.
- No schema migration is required unless a measured performance issue justifies one.
- Focused tests, lint, type-check, and production build pass.

## Out Of Scope

- Searching all platform creators or exposing a public creator directory to brands.
- Inviting or directly messaging creators, campaign applications, and negotiated deals.
- Creator ranking/scoring, audience demographics, follower counts, or analytics not backed by existing verified data.
- Exporting the roster or creator-level payout data.
