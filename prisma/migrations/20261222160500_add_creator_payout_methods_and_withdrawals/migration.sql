-- AlterEnum
ALTER TYPE "LedgerEntryType" ADD VALUE IF NOT EXISTS 'PAYOUT_DEBIT';
ALTER TYPE "LedgerEntryType" ADD VALUE IF NOT EXISTS 'PAYOUT_REVERSAL';

-- CreateEnum (idempotent in case legacy types still exist from earlier migrations)
DO $$ BEGIN
  CREATE TYPE "PayoutProvider" AS ENUM ('TELEBIRR', 'MPESA', 'BANK');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PayoutGateway" AS ENUM ('JAMI', 'CHAPA', 'TELEBIRR_DIRECT');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'PROCESSING', 'PAID', 'FAILED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "WithdrawalStatus" ADD VALUE IF NOT EXISTS 'PROCESSING';

-- AlterTable
ALTER TABLE "LedgerEntry" ADD COLUMN IF NOT EXISTS "withdrawalId" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "CreatorPayoutMethod" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" "PayoutProvider" NOT NULL,
    "accountName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "bankCode" TEXT,
    "label" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatorPayoutMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "WithdrawalRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "payoutMethodId" TEXT,
    "provider" "PayoutProvider" NOT NULL,
    "gateway" "PayoutGateway" NOT NULL,
    "accountName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "bankCode" TEXT,
    "amountSantim" INTEGER NOT NULL,
    "feeSantim" INTEGER NOT NULL DEFAULT 0,
    "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "providerRef" TEXT,
    "failureReason" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WithdrawalRequest_pkey" PRIMARY KEY ("id")
);

-- AlterTable (backfill new columns if a legacy WithdrawalRequest table already existed)
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "payoutMethodId" TEXT;
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "provider" "PayoutProvider" NOT NULL DEFAULT 'TELEBIRR';
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "gateway" "PayoutGateway" NOT NULL DEFAULT 'TELEBIRR_DIRECT';
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "accountName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "accountNumber" TEXT NOT NULL DEFAULT '';
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "bankCode" TEXT;
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "feeSantim" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT;
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "providerRef" TEXT;
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "failureReason" TEXT;
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "processedAt" TIMESTAMP(3);
ALTER TABLE "WithdrawalRequest" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "WithdrawalRequest"
SET "idempotencyKey" = 'legacy_' || "id"
WHERE "idempotencyKey" IS NULL;

ALTER TABLE "WithdrawalRequest" ALTER COLUMN "idempotencyKey" SET NOT NULL;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LedgerEntry_withdrawalId_idx" ON "LedgerEntry"("withdrawalId");
CREATE INDEX IF NOT EXISTS "CreatorPayoutMethod_userId_idx" ON "CreatorPayoutMethod"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "CreatorPayoutMethod_userId_provider_accountNumber_key" ON "CreatorPayoutMethod"("userId", "provider", "accountNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "WithdrawalRequest_idempotencyKey_key" ON "WithdrawalRequest"("idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "WithdrawalRequest_providerRef_key" ON "WithdrawalRequest"("providerRef");
CREATE INDEX IF NOT EXISTS "WithdrawalRequest_userId_createdAt_idx" ON "WithdrawalRequest"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "WithdrawalRequest_status_idx" ON "WithdrawalRequest"("status");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_withdrawalId_fkey" FOREIGN KEY ("withdrawalId") REFERENCES "WithdrawalRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CreatorPayoutMethod" ADD CONSTRAINT "CreatorPayoutMethod_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_payoutMethodId_fkey" FOREIGN KEY ("payoutMethodId") REFERENCES "CreatorPayoutMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
