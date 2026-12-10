-- CreateEnum
CREATE TYPE "ManualTransferProofStatus" AS ENUM ('SUBMITTED', 'NEEDS_CLARIFICATION', 'VERIFIED', 'REJECTED');

-- CreateTable
CREATE TABLE "ManualTransferProof" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "submittedById" TEXT,
    "channel" TEXT NOT NULL,
    "bankTransactionId" TEXT NOT NULL,
    "receiptUrl" TEXT,
    "senderName" TEXT,
    "amountSantim" INTEGER NOT NULL,
    "status" "ManualTransferProofStatus" NOT NULL DEFAULT 'SUBMITTED',
    "adminNote" TEXT,
    "verificationMethod" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ManualTransferProof_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ManualTransferProof_bankTransactionId_key" ON "ManualTransferProof"("bankTransactionId");

-- CreateIndex
CREATE INDEX "ManualTransferProof_campaignId_createdAt_idx" ON "ManualTransferProof"("campaignId", "createdAt");

-- CreateIndex
CREATE INDEX "ManualTransferProof_brandId_idx" ON "ManualTransferProof"("brandId");

-- CreateIndex
CREATE INDEX "ManualTransferProof_status_idx" ON "ManualTransferProof"("status");

-- AddForeignKey
ALTER TABLE "ManualTransferProof" ADD CONSTRAINT "ManualTransferProof_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualTransferProof" ADD CONSTRAINT "ManualTransferProof_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualTransferProof" ADD CONSTRAINT "ManualTransferProof_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualTransferProof" ADD CONSTRAINT "ManualTransferProof_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
