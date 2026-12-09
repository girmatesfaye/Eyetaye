-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN "platformFeePercent" INTEGER NOT NULL DEFAULT 10;

-- Explicitly preserve the historical 10% fee snapshot on all existing non-draft campaigns.
UPDATE "Campaign"
SET "platformFeePercent" = 10
WHERE "reviewStatus" <> 'DRAFT' OR "status" <> 'DRAFT';

