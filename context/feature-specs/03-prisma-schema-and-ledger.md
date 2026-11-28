Read `context/architecture-context.md` and `context/code-standards.md` before starting.

Create the complete PostgreSQL data model in Prisma and the cached Prisma client singleton.

## Models

Define the following models and enums in `prisma/schema.prisma`:

1. **Enums:**
   - `UserRole`: `CREATOR`, `BRAND`, `ADMIN`
   - `BrandMembershipRole`: `OWNER`, `MEMBER`
   - `CampaignReviewStatus`: `DRAFT`, `SUBMITTED`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`
   - `SocialPlatform`: `TIKTOK`, `INSTAGRAM`, `YOUTUBE`
   - `CampaignType`: `CLIPPING`, `MUSIC`, `LOGO`, `UGC`
   - `CampaignStatus`: `DRAFT`, `LIVE`, `SETTLING`, `CLOSED`
   - `SubmissionStatus`: `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `SETTLED`
   - `LedgerEntryType`: `BRAND_DEPOSIT`, `CREATOR_EARNING`, `PLATFORM_FEE`, `BRAND_REFUND`, `PAYOUT_DEBIT`, `PAYOUT_REVERSAL`
   - `WithdrawalStatus`: `PENDING`, `PAID`, `FAILED`
   - `DeliveryStatus`: `QUEUED`, `SENT`, `FAILED`, `BLOCKED`
   - `AppealStatus`: `OPEN`, `UPHELD`, `OVERRULED`

2. **Core Tables:**
   - `User`: `id`, `email` (unique, nullable), `emailVerifiedAt`, `passwordHash` (nullable), `telegramChatId` (unique, nullable), `telegramUsername`, `telebirrPhone`, `role`, `languages` (`String[]`, creator campaign-content language preferences), `categories` (`String[]`), `alertsEnabled`, `totpSecretEnc`, `totpEnabled`, `isBanned`, `createdAt`, `updatedAt`.
   - `Brand`: `id`, `name`, `website` (nullable), `createdAt`, `updatedAt`.
   - `BrandMembership`: `id`, `brandId`, `userId`, `role` (`OWNER` or `MEMBER`), `createdAt`; unique constraint on `(brandId, userId)`.
   - `SocialAccount`: `id`, `userId`, `platform`, `platformUserId`, `handle`, `accessTokenEnc`, `refreshTokenEnc`, `tokenExpiresAt`, `isActive`, timestamps. Unique constraint on `(platform, platformUserId)`.
   - `Campaign`: add required `brandId` relation to `Brand`; replace free-text `brandName` with the owning brand relation. Add `reviewStatus` (default `DRAFT`), `reviewNote`, `reviewedAt`, and nullable `reviewedById` relation to `User`. Keep the existing campaign, pricing, rights, deposit-reference, report-token, and timestamp fields.

`User.languages` and `Campaign.languages` are content-targeting preferences only. The product interface and notifications use English and have no locale field.

Brand signup creates one `Brand` and an `OWNER` `BrandMembership`; the initial release does not provide team invitations. Campaign ownership is organization-level, not a direct `User` foreign key. `Campaign.status` is the delivery/funding lifecycle, while `Campaign.reviewStatus` tracks the brand submission and admin review lifecycle.

- `Submission`: `id`, `campaignId`, `userId`, `socialAccountId`, `platform`, `postUrl` (unique per campaign), `platformPostId`, `status`, `rejectionReason`, `baselineViews`, `finalViews`, `etSharePct`, `payoutSantim`, `submittedAt`, `approvedAt`, `settledAt`.
- `LedgerEntry`: `id`, `campaignId` (nullable), `userId` (nullable), `submissionId` (nullable), `withdrawalId` (nullable), `entryType`, `amountSantim`, `note`, `createdAt`. Indexes on `userId`, `campaignId`, `entryType`.
- `WithdrawalRequest`: `id`, `userId`, `amountSantim`, `telebirrPhone`, `status`, `providerRef`, `failureReason`, `processedById`, `createdAt`, `processedAt`.
- `TelegramDelivery`: `id`, `campaignId`, `userId`, `status`, `error`, `sentAt`. Unique constraint on `(campaignId, userId)`.
- `Appeal`: `id`, `submissionId`, `userId`, `reason`, `status`, `adminNote`, `resolvedById`, `createdAt`, `resolvedAt`.

## Prisma Client

Create `lib/prisma.ts` as a cached singleton using `@prisma/adapter-pg` and `pg`, cached on `globalThis` in development.

## Current Implementation Status

- The Prisma schema includes the `BRAND` role, `Brand`, `BrandMembership`, campaign ownership, and campaign review lifecycle. The adapter-backed singleton remains in `lib/prisma.ts`, and Prisma Client has been regenerated from the updated schema.
- `20261128120000_brand_workspaces_and_campaign_review` adds the brand model and review fields while preserving existing campaign names by creating and linking a Brand for each distinct `brandName` before removing that column.
- Prisma schema validation, lint, TypeScript, and production build pass. Applying the migration and validating migration history against PostgreSQL remain pending because this workspace has no configured `DATABASE_URL`.

## Check When Done

- `npx prisma validate` and initial migration run cleanly against a configured development PostgreSQL database.
- All money fields use integer `santim` (`Int`).
- `lib/prisma.ts` exports a single cached Prisma client.
- `npm run build` passes.
