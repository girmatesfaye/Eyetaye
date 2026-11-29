-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "platforms" "SocialPlatform"[] DEFAULT ARRAY[]::"SocialPlatform"[];
