ALTER TABLE "Campaign"
    ADD COLUMN "submittedById" TEXT;

CREATE INDEX "Campaign_submittedById_idx" ON "Campaign"("submittedById");

ALTER TABLE "Campaign"
    ADD CONSTRAINT "Campaign_submittedById_fkey"
        FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "LedgerEntry"
    ADD COLUMN "depositRefCode" TEXT;

CREATE UNIQUE INDEX "LedgerEntry_depositRefCode_key" ON "LedgerEntry"("depositRefCode");