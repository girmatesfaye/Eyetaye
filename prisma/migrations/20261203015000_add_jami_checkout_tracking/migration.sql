-- Adds JamiDev checkout session and unique order ID columns to LedgerEntry for idempotent webhook settlement.
ALTER TABLE "LedgerEntry" ADD COLUMN "jamiSessionId" TEXT,
ADD COLUMN "jamiOrderId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_jamiOrderId_key" ON "LedgerEntry"("jamiOrderId");

