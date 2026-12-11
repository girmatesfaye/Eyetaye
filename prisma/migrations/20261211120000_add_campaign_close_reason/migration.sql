CREATE TYPE "CampaignCloseReason" AS ENUM ('ADMIN', 'SCHEDULED');

ALTER TABLE "Campaign"
ADD COLUMN "closeReason" "CampaignCloseReason";
