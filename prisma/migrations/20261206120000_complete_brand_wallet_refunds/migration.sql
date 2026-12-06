DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'BrandRefundStatus') THEN
    CREATE TYPE "BrandRefundStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'BrandWalletTxType') THEN
    CREATE TYPE "BrandWalletTxType" AS ENUM ('CREDIT_FROM_CAMPAIGN', 'DEBIT_TO_CAMPAIGN', 'DEBIT_REFUND_PAYOUT', 'AUTO_CREDIT_14D', 'CREDIT_REFUND_REVERSAL');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'BrandLeftoverResolution') THEN
    CREATE TYPE "BrandLeftoverResolution" AS ENUM ('CREDITED_TO_WALLET', 'REFUND_REQUESTED');
  END IF;
END $$;

ALTER TYPE "BrandWalletTxType" ADD VALUE IF NOT EXISTS 'CREDIT_REFUND_REVERSAL';

ALTER TYPE "LedgerEntryType" ADD VALUE IF NOT EXISTS 'BRAND_CREDIT';
ALTER TYPE "LedgerEntryType" ADD VALUE IF NOT EXISTS 'BRAND_WITHDRAWAL';

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "name" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "username" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "onboardingCompletedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX IF NOT EXISTS "User_username_key" ON "User"("username");

ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "isAgency" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "logoUrl" TEXT;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "industry" TEXT;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "referralSource" TEXT;

CREATE TABLE IF NOT EXISTS "BrandWalletTransaction" (
  "id" TEXT NOT NULL,
  "brandId" TEXT NOT NULL,
  "campaignId" TEXT,
  "type" "BrandWalletTxType" NOT NULL,
  "amountSantim" INTEGER NOT NULL,
  "fundingMethod" TEXT,
  "note" TEXT,
  "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BrandWalletTransaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "BrandRefundRequest" (
  "id" TEXT NOT NULL,
  "brandId" TEXT NOT NULL,
  "campaignId" TEXT,
  "fundingMethod" TEXT NOT NULL,
  "grossSantim" INTEGER NOT NULL,
  "feeSantim" INTEGER NOT NULL,
  "netSantim" INTEGER NOT NULL,
  "bankName" TEXT NOT NULL,
  "accountNumber" TEXT NOT NULL,
  "accountHolderName" TEXT NOT NULL,
  "status" "BrandRefundStatus" NOT NULL DEFAULT 'PENDING',
  "adminNote" TEXT,
  "providerRef" TEXT,
  "requestedById" TEXT,
  "processedById" TEXT,
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BrandRefundRequest_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "BrandWalletTransaction" ADD COLUMN IF NOT EXISTS "fundingMethod" TEXT;
ALTER TABLE "BrandRefundRequest" ADD COLUMN IF NOT EXISTS "requestedById" TEXT;
ALTER TABLE "BrandRefundRequest" ALTER COLUMN "campaignId" DROP NOT NULL;
ALTER TABLE "Campaign" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP(3);
ALTER TABLE "Campaign" ADD COLUMN IF NOT EXISTS "leftoverResolution" "BrandLeftoverResolution";
ALTER TABLE "LedgerEntry" ADD COLUMN IF NOT EXISTS "brandId" TEXT;
ALTER TABLE "LedgerEntry" ADD COLUMN IF NOT EXISTS "brandRefundRequestId" TEXT;
ALTER TABLE "LedgerEntry" ADD COLUMN IF NOT EXISTS "actorId" TEXT;

UPDATE "Campaign"
SET "closedAt" = "updatedAt"
WHERE "status" = 'CLOSED' AND "closedAt" IS NULL;

UPDATE "Campaign" AS campaign
SET "leftoverResolution" = 'REFUND_REQUESTED'
WHERE campaign."leftoverResolution" IS NULL
  AND EXISTS (
    SELECT 1 FROM "BrandRefundRequest" AS refund
    WHERE refund."campaignId" = campaign."id" AND refund."status" IN ('PENDING', 'PAID')
  );

UPDATE "Campaign" AS campaign
SET "leftoverResolution" = 'CREDITED_TO_WALLET'
WHERE campaign."leftoverResolution" IS NULL
  AND EXISTS (
    SELECT 1 FROM "BrandWalletTransaction" AS wallet
    WHERE wallet."campaignId" = campaign."id"
      AND wallet."type" IN ('CREDIT_FROM_CAMPAIGN', 'AUTO_CREDIT_14D')
  );

UPDATE "LedgerEntry" AS entry
SET "brandId" = campaign."brandId"
FROM "Campaign" AS campaign
WHERE entry."campaignId" = campaign."id" AND entry."brandId" IS NULL;

UPDATE "BrandRefundRequest" AS refund
SET "requestedById" = substring(refund."adminNote" FROM '^Requested by user (.+)$')
WHERE refund."requestedById" IS NULL
  AND refund."adminNote" ~ '^Requested by user .+$'
  AND EXISTS (
    SELECT 1 FROM "User" AS requester
    WHERE requester."id" = substring(refund."adminNote" FROM '^Requested by user (.+)$')
  );

CREATE INDEX IF NOT EXISTS "BrandWalletTransaction_brandId_createdAt_idx"
  ON "BrandWalletTransaction"("brandId", "createdAt");
CREATE INDEX IF NOT EXISTS "BrandWalletTransaction_campaignId_idx"
  ON "BrandWalletTransaction"("campaignId");
DROP INDEX IF EXISTS "BrandRefundRequest_campaignId_key";
CREATE INDEX IF NOT EXISTS "BrandRefundRequest_campaignId_idx"
  ON "BrandRefundRequest"("campaignId");
CREATE INDEX IF NOT EXISTS "BrandRefundRequest_status_createdAt_idx"
  ON "BrandRefundRequest"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "BrandRefundRequest_brandId_createdAt_idx"
  ON "BrandRefundRequest"("brandId", "createdAt");
CREATE INDEX IF NOT EXISTS "BrandRefundRequest_requestedById_idx"
  ON "BrandRefundRequest"("requestedById");
CREATE INDEX IF NOT EXISTS "BrandRefundRequest_processedById_idx"
  ON "BrandRefundRequest"("processedById");
CREATE INDEX IF NOT EXISTS "LedgerEntry_brandId_idx" ON "LedgerEntry"("brandId");
CREATE INDEX IF NOT EXISTS "LedgerEntry_brandRefundRequestId_idx" ON "LedgerEntry"("brandRefundRequestId");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LedgerEntry_brandId_fkey' AND conrelid = '"LedgerEntry"'::regclass) THEN
    ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_brandId_fkey"
      FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LedgerEntry_brandRefundRequestId_fkey' AND conrelid = '"LedgerEntry"'::regclass) THEN
    ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_brandRefundRequestId_fkey"
      FOREIGN KEY ("brandRefundRequestId") REFERENCES "BrandRefundRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'BrandWalletTransaction_brandId_fkey' AND conrelid = '"BrandWalletTransaction"'::regclass) THEN
    ALTER TABLE "BrandWalletTransaction" ADD CONSTRAINT "BrandWalletTransaction_brandId_fkey"
      FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'BrandWalletTransaction_campaignId_fkey' AND conrelid = '"BrandWalletTransaction"'::regclass) THEN
    ALTER TABLE "BrandWalletTransaction" ADD CONSTRAINT "BrandWalletTransaction_campaignId_fkey"
      FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'BrandRefundRequest_campaignId_fkey' AND conrelid = '"BrandRefundRequest"'::regclass) THEN
    ALTER TABLE "BrandRefundRequest" DROP CONSTRAINT "BrandRefundRequest_campaignId_fkey";
  END IF;
  ALTER TABLE "BrandRefundRequest" ADD CONSTRAINT "BrandRefundRequest_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'BrandRefundRequest_brandId_fkey' AND conrelid = '"BrandRefundRequest"'::regclass) THEN
    ALTER TABLE "BrandRefundRequest" ADD CONSTRAINT "BrandRefundRequest_brandId_fkey"
      FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'BrandRefundRequest_requestedById_fkey' AND conrelid = '"BrandRefundRequest"'::regclass) THEN
    ALTER TABLE "BrandRefundRequest" ADD CONSTRAINT "BrandRefundRequest_requestedById_fkey"
      FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'BrandRefundRequest_processedById_fkey' AND conrelid = '"BrandRefundRequest"'::regclass) THEN
    ALTER TABLE "BrandRefundRequest" ADD CONSTRAINT "BrandRefundRequest_processedById_fkey"
      FOREIGN KEY ("processedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;