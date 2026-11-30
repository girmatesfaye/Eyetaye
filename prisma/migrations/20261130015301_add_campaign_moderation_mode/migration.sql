-- CreateEnum
CREATE TYPE "ModerationMode" AS ENUM ('MANUAL', 'AUTO');

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "moderationMode" "ModerationMode" NOT NULL DEFAULT 'MANUAL';
