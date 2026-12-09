# Feature Spec 19: Configurable Brand Service Fee

Read `context/architecture-context.md`, `context/code-standards.md`, `context/system-settings/system-settings-spec.md`, and Feature Specs 13, 16, and 17 before implementation.

## Overview

Allow an administrator to set the service fee for **new campaigns** to `0%`, `5%`, or `10%` at runtime, without a redeploy. KlipET launches at `0%` to reduce the brand's initial cost while establishing repeat usage. The `5%` and `10%` rates remain available prices that can be enabled later when the business chooses.

The fee is a monetary term, not a feature flag. While a campaign is an unsubmitted, unfunded `DRAFT`, it tracks the current global setting (preventing draft-hoarding). Once a campaign is **first submitted for review, funded, or directly published by an admin**, it locks its own immutable fee-rate snapshot, so changing the global setting never changes the terms, settlement, or reports of a submitted, funded, live, or closed campaign.

## Core Decisions

1. **Runtime setting:** Register `BRAND_SERVICE_FEE_PERCENT` in `SYSTEM_SETTING_DEFINITIONS` with `defaultValue: "0"`. Its valid values are the strings `"0"`, `"5"`, and `"10"`. Do not represent this rate as a boolean `"0"` / `"1"` flag.
2. **Campaign snapshot (lock on first submission / funding / direct publish):** Add `Campaign.platformFeePercent` as an integer percentage (`@default(10)` for rolling-deploy compatibility). To prevent draft-hoarding, unsubmitted and unfunded `DRAFT` campaigns do not lock a promotional rate: their preview reflects the live global setting, and the authoritative snapshot is captured and frozen when the campaign **first transitions out of `DRAFT`** (brand submission for review, funding, or direct admin publish). Subsequent edits or `CHANGES_REQUESTED` resubmissions do not change the locked snapshot. The server-side submission/funding/publish service—not a client-supplied request field—is the authority for the locked value. Global-only for v1 (no per-campaign fee override).
3. **Existing campaigns:** Preserve current behavior by backfilling every existing non-draft (`SUBMITTED`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `LIVE`, `SETTLING`, `CLOSED`) campaign to `platformFeePercent = 10` in the additive migration. Existing unsubmitted, unfunded `DRAFT`s follow the same rule as new drafts and lock the active global setting when first submitted or funded.
4. **No retroactive repricing:** A setting change affects unsubmitted `DRAFT`s and future campaigns. It never alters submitted campaigns, `CHANGES_REQUESTED` campaigns, funded campaigns, live campaigns, or closed campaigns.
5. **Fee basis for this feature:** Preserve the settlement behavior currently implemented in `lib/ledger/settlement.ts`: `platformFeeSantim = floor(totalCreatorPayoutSantim * platformFeePercent / 100)`. The fee is calculated on creator payouts, is included within the campaign's funded budget, and is deducted from the brand's remaining campaign budget at settlement.
6. **Canonical wording:** User-facing copy must say that the fee is a percentage of settled creator payouts. Do not describe it as a percentage of total budget or total spend. Feature Spec 13 and any older copy that describes a different basis must be reconciled in the implementation PR; do not silently change the fee basis while adding the setting.
7. **Integer santim only:** Fee and payout calculations use integer santim. No floating-point money calculations.

## Settlement Formula

For fee rate `r = platformFeePercent` and campaign budget `B`:

```text
maxCreatorPayoutSantim = floor(B * 100 / (100 + r))
platformFeeSantim = floor(totalCreatorPayoutSantim * r / 100)
totalSpentSantim = totalCreatorPayoutSantim + platformFeeSantim
brandRefundSantim = max(0, B - totalSpentSantim)
```

For `r = 0`, creators may use the full budget and the platform fee is zero. For `r = 5`, `maxCreatorPayoutSantim = floor(B * 100 / 105)` and `platformFeeSantim = floor(creator payouts * 5 / 100)`. For `r = 10`, this preserves the current `floor(B * 10 / 11)` creator-pool cap and `floor(creator payouts / 10)` platform fee. Any integer-santim rounding remainder remains a brand refund when applicable.

The fee snapshot must be supplied to the pure settlement function. The worker must never fetch the current global setting to settle an existing campaign.

## Affected Surfaces

1. **Settings registry and seed:** `lib/system-settings.ts`, `scripts/seed-settings.ts`. Seed the new setting idempotently; updates may refresh its description but must never overwrite the live value.
2. **Admin settings API and UI:** `app/api/admin/settings/route.ts`, `app/api/admin/settings/[syscode]/route.ts`, `app/admin/settings/page.tsx`, and `components/admin/system-settings-view.tsx`. Keep existing boolean controls such as Jami checkout unchanged. Render this setting as a fee-rate control showing `0%`, `5%`, or `10%`; validate only these three values for this syscode. Preserve admin authorization, actor attribution, and cache invalidation.
3. **Campaign persistence, creation, and submission:** `prisma/schema.prisma`, `lib/brand/campaigns.ts`, and `lib/admin/campaigns.ts`. Keep `platformFeePercent` required in TypeScript domain/service types so callers cannot accidentally fall back to the DB default. On `DRAFT` creation, initialize with the current setting; on **first submission (`DRAFT -> SUBMITTED`), funding, or direct admin publish**, refresh and lock `platformFeePercent` from the live setting. Do not accept the rate from API request bodies, and do not change it on `CHANGES_REQUESTED` resubmissions or post-submission edits.
4. **Development seeding:** `scripts/seed-campaigns.ts` must initialize the fee snapshot explicitly for newly seeded preview campaigns and must not overwrite an existing campaign's fee snapshot.
5. **Settlement math and worker:** `lib/ledger/settlement.ts` and `worker/jobs/settlement.ts`. Compute from the campaign snapshot and write a rate-specific `PLATFORM_FEE` note when the fee is greater than zero. At 0%, do not write a zero-value fee entry.
6. **Brand creation, editing, and submission UI:** `app/brand/campaigns/new/page.tsx`, `app/brand/campaigns/[id]/edit/page.tsx`, `components/brand/brand-campaign-form.tsx`, `components/brand/brand-campaign-detail.tsx`, and supporting brand campaign serializers. On `new` and `DRAFT` edit screens, display `"Current fee: X% (locked when submitted)"` using the live setting and update the estimated creator pool/fee split using the same integer formula. Once submitted/funded, display the locked campaign snapshot. If the global rate changes between form load and submission, return the authoritative locked rate and surface a clear notice to the brand.
7. **Brand detail and reports:** `lib/brand/campaigns.ts`, `components/brand/brand-campaign-detail.tsx`, `lib/reports/public-report.ts`, `lib/reports/public-report-math.ts`, and `components/reports/public-report-view.tsx`. Include the campaign snapshot in brand/public report data and display the correct rate. Closed-campaign monetary totals must continue to come from immutable ledger entries, not be recomputed from the current setting.
8. **Documentation:** Reconcile the fee wording/formula in `context/architecture-context.md`, `context/project-overview.md`, Feature Specs 13 and 16, and relevant progress notes so product, settlement, and report descriptions agree.

## Migration and Compatibility

- Add `platformFeePercent` with a database default of `10` for compatibility with the currently deployed application and any creation path that may temporarily omit the field during deployment.
- Backfill existing campaign rows to `10` explicitly. The deployed campaign creation services must explicitly save the current system-setting value, including `0`, for new campaigns.
- Keep `SystemSetting` standalone. Do not add a foreign key from `Campaign` to `SystemSetting`; the campaign snapshot is the durable contractual value.
- This requires an additive Prisma migration. Resolve the repository's existing migration-history drift and pending Feature 18 migration safely. Do not reset or discard database data to apply this migration.
- During a rolling deployment, old application instances continue using the database default of 10. New application instances read the setting and snapshot 0 or 10. Verify deployment ordering and the active database schema before enabling the new behavior.

## Settings Semantics and Failure Handling

- Missing setting row, database read failure, or invalid stored value resolves to 0% for new campaign creation; fail closed rather than charging an unexpected fee.
- Parse and validate the setting in a shared server-side helper. Do not use `isFeatureEnabled`, whose contract is specifically `value === "1"`.
- Admin updates accept only `"0"`, `"5"`, or `"10"` for this setting. Existing boolean settings continue to accept only `"0"` or `"1"`.
- Campaign submission/funding/publish must return the locked fee snapshot so the brand's next page displays the authoritative terms and can notify the brand if the rate changed while the draft was open. The server-side snapshot is authoritative.
- The existing settings cache has a short TTL. Cache invalidation must occur after an admin write; if multiple app processes are used, allow for the documented TTL propagation delay. Settlement is unaffected by cache state because it uses the campaign snapshot.

## Implementation Sequence

1. Confirm the fee basis above and reconcile conflicting Feature 13 wording before changing calculation code.
2. Extend the typed settings registry, fee-specific parser/validation, seed behavior, and admin fee-rate control while preserving existing feature toggles.
3. Add the campaign snapshot field and a data-preserving migration that backfills existing campaigns to 10. Apply it only after resolving migration drift without a reset.
4. Lock the configured value on first submission (`DRAFT -> SUBMITTED`), funding, or direct admin publish (and initialize on draft creation); keep `CHANGES_REQUESTED` resubmissions locked to the original submission rate, and prevent all update schemas from accepting a client override.
5. Generalize pure settlement math to accept the campaign rate and have the worker use only the persisted snapshot.
6. Update brand estimates, brand detail, public report disclosure, and rate-specific ledger notes. Keep ledger-derived historical totals unchanged.
7. Update the development seed and product/architecture/feature documentation.
8. Deploy with the global setting at 0%, verify old campaigns retain 10% and new campaigns receive 0%, then enable 10% only through the admin setting when intentionally approved.

## Verification

- **Settings:** Missing, invalid, and database-error values resolve to 0%; only `0`, `5`, and `10` are accepted for this setting; other existing boolean settings still accept 0 and 1; seed reruns preserve administrator-selected values.
- **Migration:** Existing non-draft campaigns (submitted, changes requested, approved, live, settling, closed) are backfilled to 10; the migration is additive and data-preserving; no database reset is used.
- **Draft-hoarding & locking:** Unsubmitted `DRAFT`s reflect the live setting (`"Current fee: X% (locked when submitted)"`). First submission, funding, or direct admin publish locks `platformFeePercent`; `CHANGES_REQUESTED` resubmissions preserve the locked rate; request bodies cannot forge the fee; edits cannot alter the snapshot; development seed reruns do not overwrite it.
- **Settlement at 0% / 5% / 10%:** At 0%, full budget is available to creator payouts, fee is zero, and no `PLATFORM_FEE` entry is written. At 5% and 10%, creator-pool cap (`floor(B * 100 / (100 + r))`), fee rounding, total spend, and brand refund match the formula; existing 10% test expectations remain unchanged.
- **Grandfathering:** Submit/fund a campaign at 0%, change the global setting to 5% or 10%, and settle it; it remains at 0%. Repeat with a campaign submitted at 10%, change the setting to 0%, and verify it remains at 10%. Verify a `DRAFT` created at 0% and submitted after the setting changes to 5% locks at 5%.
- **Disclosure:** New campaign estimates, saved draft edit screens, brand detail, and public reports display the campaign snapshot and the same fee basis. Public report dollar/ETB values remain ledger-derived.
- **Regression:** Reconciliation totals, Brand Credit funding, JamiDev checkout, campaign review/publish, settlement idempotency, and existing wallet behavior remain unchanged apart from the configured fee on newly created campaigns.
- Run focused unit tests, `npm test`, `npx tsc --noEmit`, lint for touched files, Prisma validation/generation, and `npm run build`. Verify the migration and both fee states in staging before production rollout.