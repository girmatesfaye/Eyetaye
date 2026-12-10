# Feature 21: Campaign Link-in-Bio Requirement & Reference Materials

Read `context/feature-specs/17-brand-workspace-and-campaign-management.md`, `context/feature-specs/10-creator-discover-and-campaign-detail.md`, and `context/architecture-context.md` before implementation.

Extend the existing brand campaign builder with an optional link-in-bio requirement and a structured list of creator reference links. Keep the existing brand assets folder and example-post fields as dedicated inputs; this feature does not replace or reinterpret them.

## Product Requirements

### Link in bio

- Add an optional **Ask creators to add a link in bio** control, off by default for existing and new campaigns.
- When enabled, require one brand-provided HTTPS URL (for example, a website or app download link). Store no URL when the requirement is disabled.
- On the public creator campaign detail page, show that adding the supplied URL to the creator's bio is required and make the URL easy to open or copy.
- Do not block clip submission based on this requirement and do not claim the bio was automatically verified. V1 relies on the existing manual review process; it adds no creator attestation or provider API checks.
- Do not add a duration/retention rule in v1. A policy for how long the URL must remain in a creator's bio has not been defined.

### Reference materials

- Allow brands to add and order up to 10 reference links per campaign.
- Each reference has a required human-readable label (1–80 characters) and an HTTPS URL (maximum 2,048 characters).
- Allow adding and removing links. Preserve order when editing and display them in that order to creators.
- Keep the existing **Brand assets folder** and **Example post** fields separate and prominent. Do not duplicate their URLs in the reference list automatically.
- Display references as labeled external links; do not embed or automatically fetch third-party content.

## Implementation Plan

1. **Persistence (`prisma/schema.prisma`):**
   - Add `Campaign.requiresBioLink Boolean @default(false)` and nullable `Campaign.bioLinkUrl String?`.
   - Add a `CampaignReference` relation with `id`, `campaignId`, `label`, `url`, and integer `position`; cascade reference deletion when a campaign is deleted. Add an index on `(campaignId, position)`.
   - Create and apply an additive migration. Existing campaigns default to no bio-link requirement and no references; no campaign or ledger data is rewritten.
2. **Brand validation and service (`lib/brand/campaigns.ts`):**
   - Extend the strict create/update schemas with the conditional bio-link fields and a maximum-10 reference array.
   - Validate URLs as HTTPS, trim labels, reject empty labels, and enforce field lengths and list bounds on the server as well as in the UI.
   - For updates, validate the effective state after applying the patch: an enabled requirement must have a URL, and a disabled requirement must have a null URL.
   - Persist campaign fields and reference links atomically. On an update, replace the ordered reference list in the same transaction as the campaign update; preserve the existing brand-membership and draft-edit authorization rules from Feature 17.
3. **Brand form (`lib/brand/campaign-form.ts`, `components/brand/brand-campaign-form.tsx`):**
   - Add fields to the form state and create/edit hydration.
   - Add the conditional link-in-bio toggle and URL input under **Other content requirements**.
   - Add repeatable labeled URL rows under **Reference materials**, with add/remove controls, clear ordering, and a disabled/add-limit state at 10 entries.
   - Keep the current asset upload/folder and example-post controls unchanged and separately labeled.
4. **Creator detail (`lib/campaigns/public.ts`, campaign detail UI):**
   - Include the bio-link requirement and ordered references only in the public campaign detail selection; leave Discover list responses unchanged.
   - Show the required URL and labeled reference links on the creator campaign detail page. Continue serving them only for campaigns already visible under the existing public campaign availability rules.
   - Keep third-party links as explicit user-initiated navigation; open new tabs with `noopener noreferrer` where applicable.
5. **Tests and verification:**
   - Extend brand campaign service/API tests for valid data, invalid/non-HTTPS URLs, missing URL when enabled, URL clearing when disabled, empty/overlong labels, more than 10 links, ordering, and cross-brand authorization.
   - Test creator detail serialization and rendering for enabled/disabled bio-link requirements, ordered references, and campaigns with no new metadata.
   - Verify existing campaign creation/editing and Discover list payloads remain backward-compatible.
   - Run the focused campaign tests, `npx prisma validate`, `npx tsc --noEmit`, focused ESLint, and `npm run build`; apply the migration through the repository's Prisma migration workflow and verify migration status.

## Scope Boundaries

- No changes to campaign pricing, settlement, ledger entries, moderation states, or funding flow.
- No new hashtag/mention, sound, caption, creator targeting, or campaign visibility controls.
- No file upload support for reference materials; links only.
- No automatic inspection of creator profile bios, link availability checks against external services, creator attestation, or bio-link retention deadline in v1.
- Do not add these fields to Discover cards or public report pages.

## Check When Done

- A brand can save a draft with the bio-link requirement disabled and no bio URL.
- Enabling the requirement requires a valid HTTPS URL; disabling it clears the stored URL.
- A brand can create and edit up to 10 ordered references, each with a valid label and HTTPS URL.
- Invalid payloads are rejected by the server even when client-side validation is bypassed.
- Another brand cannot read or modify campaign reference data by changing the campaign ID.
- Creators can see the required bio URL and all references, in order, on a publicly visible campaign detail page.
- Existing campaigns and Discover list responses continue to work without references or a bio-link URL.
- No ledger, campaign funding, submission eligibility, or automatic verification behavior changes.
- `npm run build` passes.

## Open Questions

- If brands later need to require the bio link for a specific number of days, define the allowed durations and how compliance is reviewed before adding a duration field.
- If product later requires creators to attest that they added the link, define when the attestation is made and whether it is enforceable before adding a submission gate.
