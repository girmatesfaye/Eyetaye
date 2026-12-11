-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "bioLinkUrl" TEXT,
ADD COLUMN     "requiresBioLink" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CampaignReference" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "CampaignReference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CampaignReference_campaignId_position_idx" ON "CampaignReference"("campaignId", "position");

-- AddForeignKey
ALTER TABLE "CampaignReference" ADD CONSTRAINT "CampaignReference_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

