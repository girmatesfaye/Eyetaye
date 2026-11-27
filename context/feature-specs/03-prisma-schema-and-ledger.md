Read `context/architecture-context.md` and `context/code-standards.md` before starting.

Create the complete PostgreSQL data model in Prisma and the cached Prisma client singleton.

## Models

Define the following models and enums in `prisma/schema.prisma`:

1. **Enums:**
   - `UserRole`: `CREATOR`, `ADMIN`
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
   - `SocialAccount`: `id`, `userId`, `platform`, `platformUserId`, `handle`, `accessTokenEnc`, `refreshTokenEnc`, `tokenExpiresAt`, `isActive`, timestamps. Unique constraint on `(platform, platformUserId)`.
   - `Campaign`: `id`, `brandName`, `title`, `brief` (English), `assetsUrl`, `type`, `status`, `budgetSantim`, `spentSantim`, `cpmSantim`, `flatFeeSantim` (default `0`), `minViews`, `capPerPostSantim`, `capPerCreatorSantim`, `minEtSharePct`, `maxSubsPerDay`, `categories` (`String[]`), `languages` (`String[]`, campaign content languages), `depositRefCode` (unique), `publicReportToken` (unique), `rightsConfirmedAt`, `endsAt`, `isFeatured`, timestamps.

`User.languages` and `Campaign.languages` are content-targeting preferences only. The product interface and notifications use English and have no locale field.

- `Submission`: `id`, `campaignId`, `userId`, `socialAccountId`, `platform`, `postUrl` (unique per campaign), `platformPostId`, `status`, `rejectionReason`, `baselineViews`, `finalViews`, `etSharePct`, `payoutSantim`, `submittedAt`, `approvedAt`, `settledAt`.
- `LedgerEntry`: `id`, `campaignId` (nullable), `userId` (nullable), `submissionId` (nullable), `withdrawalId` (nullable), `entryType`, `amountSantim`, `note`, `createdAt`. Indexes on `userId`, `campaignId`, `entryType`.
- `WithdrawalRequest`: `id`, `userId`, `amountSantim`, `telebirrPhone`, `status`, `providerRef`, `failureReason`, `processedById`, `createdAt`, `processedAt`.
- `TelegramDelivery`: `id`, `campaignId`, `userId`, `status`, `error`, `sentAt`. Unique constraint on `(campaignId, userId)`.
- `Appeal`: `id`, `submissionId`, `userId`, `reason`, `status`, `adminNote`, `resolvedById`, `createdAt`, `resolvedAt`.

## Prisma Client

Create `lib/prisma.ts` as a cached singleton using `@prisma/adapter-pg` and `pg`, cached on `globalThis` in development.

## Check When Done

- `npx prisma validate` and initial migration run cleanly.
- All money fields use integer `santim` (`Int`).
- `lib/prisma.ts` exports a single cached Prisma client.
- `npm run build` passes.
