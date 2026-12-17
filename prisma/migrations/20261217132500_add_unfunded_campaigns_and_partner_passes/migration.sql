-- CreateEnum
CREATE TYPE "CampaignFundingMode" AS ENUM ('PREPAID', 'UNFUNDED');

-- AlterTable
ALTER TABLE "Brand" ADD COLUMN     "unfundedAccessExpiresAt" TIMESTAMP(3),
ADD COLUMN     "unfundedCampaignCredits" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "fundingMode" "CampaignFundingMode" NOT NULL DEFAULT 'PREPAID',
ADD COLUMN     "perksSummary" TEXT,
ADD COLUMN     "unfundedCreditConsumed" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "UnfundedAccessCode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "creditsGranted" INTEGER NOT NULL,
    "maxRedemptions" INTEGER NOT NULL DEFAULT 1,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "brandId" TEXT,
    "isRevoked" BOOLEAN NOT NULL DEFAULT false,
    "createdByAdminId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UnfundedAccessCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnfundedCodeRedemption" (
    "id" TEXT NOT NULL,
    "codeId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "redeemedByUserId" TEXT NOT NULL,
    "creditsGranted" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UnfundedCodeRedemption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UnfundedAccessCode_code_key" ON "UnfundedAccessCode"("code");

-- CreateIndex
CREATE INDEX "UnfundedAccessCode_brandId_idx" ON "UnfundedAccessCode"("brandId");

-- CreateIndex
CREATE INDEX "UnfundedAccessCode_isRevoked_expiresAt_idx" ON "UnfundedAccessCode"("isRevoked", "expiresAt");

-- CreateIndex
CREATE INDEX "UnfundedCodeRedemption_brandId_idx" ON "UnfundedCodeRedemption"("brandId");

-- CreateIndex
CREATE INDEX "UnfundedCodeRedemption_redeemedByUserId_idx" ON "UnfundedCodeRedemption"("redeemedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "UnfundedCodeRedemption_codeId_brandId_key" ON "UnfundedCodeRedemption"("codeId", "brandId");

-- AddForeignKey
ALTER TABLE "UnfundedAccessCode" ADD CONSTRAINT "UnfundedAccessCode_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnfundedCodeRedemption" ADD CONSTRAINT "UnfundedCodeRedemption_codeId_fkey" FOREIGN KEY ("codeId") REFERENCES "UnfundedAccessCode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UnfundedCodeRedemption" ADD CONSTRAINT "UnfundedCodeRedemption_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
