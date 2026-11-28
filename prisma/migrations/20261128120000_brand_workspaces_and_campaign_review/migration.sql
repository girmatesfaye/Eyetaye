-- Add brand workspace and campaign review lifecycle support.
ALTER TYPE "UserRole" ADD VALUE 'BRAND' BEFORE 'ADMIN';

CREATE TYPE "BrandMembershipRole" AS ENUM ('OWNER', 'MEMBER');
CREATE TYPE "CampaignReviewStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED');

CREATE TABLE "Brand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "website" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BrandMembership" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "BrandMembershipRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrandMembership_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Campaign"
    ADD COLUMN "brandId" TEXT,
    ADD COLUMN "reviewStatus" "CampaignReviewStatus" NOT NULL DEFAULT 'DRAFT',
    ADD COLUMN "reviewNote" TEXT,
    ADD COLUMN "reviewedAt" TIMESTAMP(3),
    ADD COLUMN "reviewedById" TEXT;

INSERT INTO "Brand" ("id", "name", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, "brandName", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Campaign"
GROUP BY "brandName";

UPDATE "Campaign" AS campaign
SET "brandId" = brand."id"
FROM "Brand" AS brand
WHERE brand."name" = campaign."brandName";

ALTER TABLE "Campaign"
    ALTER COLUMN "brandId" SET NOT NULL,
    DROP COLUMN "brandName";

CREATE UNIQUE INDEX "BrandMembership_brandId_userId_key" ON "BrandMembership"("brandId", "userId");
CREATE INDEX "BrandMembership_userId_idx" ON "BrandMembership"("userId");
CREATE INDEX "Campaign_brandId_status_idx" ON "Campaign"("brandId", "status");
CREATE INDEX "Campaign_reviewStatus_idx" ON "Campaign"("reviewStatus");

ALTER TABLE "BrandMembership"
    ADD CONSTRAINT "BrandMembership_brandId_fkey"
        FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BrandMembership_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Campaign"
    ADD CONSTRAINT "Campaign_brandId_fkey"
        FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "Campaign_reviewedById_fkey"
        FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;