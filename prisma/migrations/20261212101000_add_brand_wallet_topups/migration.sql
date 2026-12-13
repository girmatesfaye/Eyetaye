CREATE TYPE "BrandWalletTopUpStatus" AS ENUM (
  'AWAITING_TRANSFER',
  'SUBMITTED',
  'NEEDS_CLARIFICATION',
  'VERIFIED',
  'REJECTED',
  'CANCELLED'
);

CREATE TABLE "BrandWalletTopUp" (
  "id" TEXT NOT NULL,
  "brandId" TEXT NOT NULL,
  "campaignId" TEXT,
  "requestedById" TEXT NOT NULL,
  "amountSantim" INTEGER NOT NULL,
  "referenceCode" TEXT NOT NULL,
  "bankTransactionId" TEXT,
  "channel" TEXT,
  "receiptUrl" TEXT,
  "senderName" TEXT,
  "status" "BrandWalletTopUpStatus" NOT NULL DEFAULT 'AWAITING_TRANSFER',
  "adminNote" TEXT,
  "verificationMethod" TEXT,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BrandWalletTopUp_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "BrandWalletTransaction" ADD COLUMN "topUpId" TEXT;

CREATE TABLE "BankTransactionClaim" (
  "bankTransactionId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BankTransactionClaim_pkey" PRIMARY KEY ("bankTransactionId")
);

INSERT INTO "BankTransactionClaim" ("bankTransactionId")
SELECT "bankTransactionId" FROM "ManualTransferProof"
ON CONFLICT ("bankTransactionId") DO NOTHING;

CREATE UNIQUE INDEX "BrandWalletTopUp_referenceCode_key" ON "BrandWalletTopUp"("referenceCode");
CREATE UNIQUE INDEX "BrandWalletTopUp_bankTransactionId_key" ON "BrandWalletTopUp"("bankTransactionId");
CREATE INDEX "BrandWalletTopUp_brandId_status_createdAt_idx" ON "BrandWalletTopUp"("brandId", "status", "createdAt");
CREATE INDEX "BrandWalletTopUp_campaignId_status_idx" ON "BrandWalletTopUp"("campaignId", "status");
CREATE UNIQUE INDEX "BrandWalletTransaction_topUpId_key" ON "BrandWalletTransaction"("topUpId");

ALTER TABLE "BrandWalletTopUp" ADD CONSTRAINT "BrandWalletTopUp_brandId_fkey"
  FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BrandWalletTopUp" ADD CONSTRAINT "BrandWalletTopUp_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BrandWalletTopUp" ADD CONSTRAINT "BrandWalletTopUp_requestedById_fkey"
  FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BrandWalletTopUp" ADD CONSTRAINT "BrandWalletTopUp_reviewedById_fkey"
  FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BrandWalletTransaction" ADD CONSTRAINT "BrandWalletTransaction_topUpId_fkey"
  FOREIGN KEY ("topUpId") REFERENCES "BrandWalletTopUp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
