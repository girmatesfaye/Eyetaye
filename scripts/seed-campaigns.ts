import "dotenv/config";

import { randomBytes } from "node:crypto";
import { LedgerEntryType } from "@prisma/client";
import { prisma } from "../lib/prisma";

const brandName = "KlipET Preview Brand";
const demoDepositNote = "DEMO DATA ONLY: simulated funding for local UI preview; not a real bank deposit.";
const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const demoCampaigns = [
  {
    title: "Addis After Dark: Music Video Clips",
    type: "MUSIC" as const,
    category: "Music",
    brief: "Create a vertical short using the supplied performance footage. Keep the artist and track credit visible, use the original audio, and publish from your own linked account.",
    coverImageUrl: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=960&q=80",
    budgetSantim: 1_000_000,
    spentSantim: 235_000,
    cpmSantim: 15_000,
    flatFeeSantim: 5_000,
    capPerPostSantim: 300_000,
    capPerCreatorSantim: 600_000,
    minEtSharePct: 35,
    isFeatured: true,
    platforms: ["TIKTOK", "INSTAGRAM"] as const,
    depositRefCode: "KLP-DEMO-101",
    languages: ["Amharic", "English"],
    endsInDays: 21,
  },
  {
    title: "Blue Nile Arena: Best Plays",
    type: "CLIPPING" as const,
    category: "Gaming",
    brief: "Turn one tournament moment into a fast-paced vertical edit. Preserve the player names and event context, and do not imply an official endorsement by the game publisher.",
    coverImageUrl: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=960&q=80",
    budgetSantim: 800_000,
    spentSantim: 190_000,
    cpmSantim: 12_000,
    flatFeeSantim: 0,
    capPerPostSantim: 250_000,
    capPerCreatorSantim: 500_000,
    minEtSharePct: 25,
    isFeatured: true,
    platforms: ["TIKTOK", "YOUTUBE"] as const,
    depositRefCode: "KLP-DEMO-102",
    languages: ["Amharic", "English"],
    endsInDays: 18,
  },
  {
    title: "Saba Streetwear: Fit Check",
    type: "UGC" as const,
    category: "Fashion",
    brief: "Show the clothing in a natural try-on or outfit clip. Keep the garment details visible, use your own words, and avoid unverified product claims.",
    coverImageUrl: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=960&q=80",
    budgetSantim: 650_000,
    spentSantim: 110_000,
    cpmSantim: 10_000,
    flatFeeSantim: 25_000,
    capPerPostSantim: 220_000,
    capPerCreatorSantim: 400_000,
    minEtSharePct: 40,
    isFeatured: false,
    platforms: ["TIKTOK", "INSTAGRAM"] as const,
    depositRefCode: "KLP-DEMO-103",
    languages: ["Amharic", "Afaan Oromoo"],
    endsInDays: 16,
  },
  {
    title: "Lalibela Legends: Logo Reveal",
    type: "LOGO" as const,
    category: "Culture",
    brief: "Build a short reveal around the supplied logo animation. Keep the logo intact, place it on a clear background, and do not alter its proportions or colors.",
    coverImageUrl: "https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=960&q=80",
    budgetSantim: 500_000,
    spentSantim: 80_000,
    cpmSantim: 8_000,
    flatFeeSantim: 0,
    capPerPostSantim: 160_000,
    capPerCreatorSantim: 320_000,
    minEtSharePct: 30,
    isFeatured: false,
    platforms: ["INSTAGRAM", "YOUTUBE"] as const,
    depositRefCode: "KLP-DEMO-104",
    languages: ["Amharic", "English"],
    endsInDays: 14,
  },
] as const;

async function seedCampaigns() {
  if (process.env.NODE_ENV !== "development" || process.env.DEMO_CAMPAIGN_SEED !== "1") {
    throw new Error("Campaign demo seed is development-only. Run with NODE_ENV=development and DEMO_CAMPAIGN_SEED=1.");
  }

  let brand = await prisma.brand.findFirst({ where: { name: brandName }, select: { id: true } });
  if (!brand) brand = await prisma.brand.create({ data: { name: brandName }, select: { id: true } });

  let createdCount = 0;
  for (const [index, campaign] of demoCampaigns.entries()) {
    const existing = await prisma.campaign.findUnique({
      where: { depositRefCode: campaign.depositRefCode },
      select: { id: true, brandId: true, budgetSantim: true },
    });
    if (existing) {
      const deposit = await prisma.ledgerEntry.findUnique({
        where: { depositRefCode: campaign.depositRefCode },
        select: { campaignId: true, amountSantim: true, entryType: true },
      });
      if (
        existing.brandId !== brand.id ||
        existing.budgetSantim !== campaign.budgetSantim ||
        deposit?.campaignId !== existing.id ||
        deposit.amountSantim !== campaign.budgetSantim ||
        deposit.entryType !== LedgerEntryType.BRAND_DEPOSIT
      ) {
        throw new Error(`Existing demo campaign ${campaign.depositRefCode} does not match the seed. No records were changed.`);
      }
      await prisma.campaign.update({
        where: { id: existing.id },
        data: { platforms: [...campaign.platforms] },
      });
      continue;
    }

    await prisma.$transaction(async (transaction) => {
      const created = await transaction.campaign.create({
        data: {
          brandId: brand.id,
          title: campaign.title,
          brief: campaign.brief,
          coverImageUrl: campaign.coverImageUrl,
          type: campaign.type,
          status: "LIVE",
          reviewStatus: "APPROVED",
          budgetSantim: campaign.budgetSantim,
          spentSantim: campaign.spentSantim,
          platformFeePercent: 0,
          cpmSantim: campaign.cpmSantim,
          flatFeeSantim: campaign.flatFeeSantim,
          minViews: 1_000,
          capPerPostSantim: campaign.capPerPostSantim,
          capPerCreatorSantim: campaign.capPerCreatorSantim,
          minEtSharePct: campaign.minEtSharePct,
          maxSubsPerDay: 5,
          categories: [campaign.category],
          languages: [...campaign.languages],
          platforms: [...campaign.platforms],
          depositRefCode: campaign.depositRefCode,
          publicReportToken: randomBytes(24).toString("base64url"),
          rightsConfirmedAt: new Date(),
          endsAt: daysFromNow(campaign.endsInDays),
          isFeatured: campaign.isFeatured,
        },
      });
      await transaction.ledgerEntry.create({
        data: {
          campaignId: created.id,
          entryType: LedgerEntryType.BRAND_DEPOSIT,
          amountSantim: campaign.budgetSantim,
          depositRefCode: campaign.depositRefCode,
          note: demoDepositNote,
        },
      });
    });
    createdCount += 1;
    console.log(`Seeded demo campaign ${index + 1}/${demoCampaigns.length}: ${campaign.title}`);
  }

  console.log(`Campaign demo seed complete. Created ${createdCount}; already present ${demoCampaigns.length - createdCount}.`);
  console.log("All associated deposits are simulated development data, not real funds.");
}

seedCampaigns()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Campaign seeding failed.";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
