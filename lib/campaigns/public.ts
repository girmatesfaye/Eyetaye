// Public campaign discovery queries, availability filtering, and campaign detail payloads.
import "server-only";

import { CampaignStatus, CampaignType, type Prisma } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { publicCampaignAvailabilityWhere } from "@/lib/campaigns/availability";

export const campaignListQuerySchema = z.object({
  type: z.enum(["ALL", "CLIPPING", "MUSIC", "LOGO", "UGC"]).default("ALL"),
  platform: z.enum(["ALL", "TIKTOK", "INSTAGRAM", "YOUTUBE"]).default("ALL"),
  compensation: z.enum(["all", "paid", "free"]).default("paid"),
  q: z.string().trim().max(100).optional(),
  language: z.string().trim().min(1).max(50).optional(),
  category: z.string().trim().min(1).max(50).optional(),
  section: z.enum(["featured", "new", "all"]).default("all"),
});

export const publicCampaignSelect = {
  id: true,
  title: true,
  coverImageUrl: true,
  type: true,
  fundingMode: true,
  perksSummary: true,
  categories: true,
  languages: true,
  platforms: true,
  budgetSantim: true,
  spentSantim: true,
  cpmSantim: true,
  flatFeeSantim: true,
  capPerPostSantim: true,
  endsAt: true,
  createdAt: true,
  isFeatured: true,
  brand: { select: { name: true } },
} satisfies Prisma.CampaignSelect;

const publicCampaignDetailSelect = {
  ...publicCampaignSelect,
  brand: { select: { name: true, logoUrl: true } },
  brief: true,
  assetsUrl: true,
  exampleVideoUrl: true,
  status: true,
  minViews: true,
  capPerPostSantim: true,
  capPerCreatorSantim: true,
  maxSubsPerDay: true,
  dosRules: true,
  dontsRules: true,
  requiresBioLink: true,
  bioLinkUrl: true,
  references: {
    orderBy: { position: "asc" },
    select: {
      id: true,
      label: true,
      url: true,
      position: true,
    },
  },
} satisfies Prisma.CampaignSelect;

export type CampaignListQuery = z.infer<typeof campaignListQuerySchema>;

const transientConnectionCodes = new Set([
  "EAI_AGAIN",
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "P1001",
  "P1002",
  "P1017",
]);

export function isTransientDatabaseConnectionError(error: unknown): boolean {
  const pending = [error];
  const visited = new Set<object>();

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || typeof current !== "object" || visited.has(current)) continue;
    visited.add(current);

    const details = current as { code?: unknown; message?: unknown; cause?: unknown };
    if (typeof details.code === "string" && transientConnectionCodes.has(details.code)) return true;
    const message = details.message;
    if (typeof message === "string" && [...transientConnectionCodes].some((code) => message.includes(code))) return true;
    if (details.cause && typeof details.cause === "object") pending.push(details.cause);
  }

  return false;
}

function withRemainingBudget<T extends { budgetSantim: number; spentSantim: number }>(campaign: T) {
  return {
    ...campaign,
    remainingBudgetSantim: campaign.budgetSantim - campaign.spentSantim,
    remainingBudgetPercent: campaign.budgetSantim > 0
      ? Math.max(0, Math.min(100, Math.round(((campaign.budgetSantim - campaign.spentSantim) / campaign.budgetSantim) * 100)))
      : 0,
  };
}

export async function listPublicCampaigns(
  filters: Pick<CampaignListQuery, "type" | "platform" | "q" | "language" | "category"> & {
    compensation?: CampaignListQuery["compensation"];
  } = { type: "ALL", platform: "ALL" },
) {
  "use cache";
  cacheTag("public-campaigns");
  cacheLife({ revalidate: 60 });
  const campaigns = await prisma.campaign.findMany({
    where: {
      ...publicCampaignAvailabilityWhere(new Date()),
      ...(filters.type && filters.type !== "ALL" ? { type: filters.type as CampaignType } : {}),
      ...(filters.platform && filters.platform !== "ALL"
        ? { OR: [{ platforms: { isEmpty: true } }, { platforms: { has: filters.platform } }] }
        : {}),
      ...(filters.compensation === "paid"
        ? { fundingMode: "PREPAID" }
        : filters.compensation === "free"
          ? { fundingMode: "UNFUNDED" }
          : {}),
      ...(filters.q ? { title: { contains: filters.q, mode: "insensitive" } } : {}),
      ...(filters.language ? { languages: { has: filters.language } } : {}),
      ...(filters.category ? { categories: { has: filters.category } } : {}),
    },
    orderBy: { createdAt: "desc" },
    select: publicCampaignSelect,
  });

  return campaigns
    .map(withRemainingBudget)
    .filter((campaign) => campaign.fundingMode === "UNFUNDED" || campaign.remainingBudgetSantim > 0);
}

export async function getPublicCampaignFacets() {
  "use cache";
  cacheTag("public-campaigns");
  cacheLife({ revalidate: 60 });
  const campaigns = await prisma.campaign.findMany({
    where: publicCampaignAvailabilityWhere(new Date()),
    select: { categories: true, languages: true },
  });
  const categories = [...new Set(campaigns.flatMap((campaign) => campaign.categories))].sort((a, b) => a.localeCompare(b));
  const languages = [...new Set(campaigns.flatMap((campaign) => campaign.languages))].sort((a, b) => a.localeCompare(b));
  return { categories, languages };
}

export async function getPublicDiscoverData(
  filters: Pick<CampaignListQuery, "type" | "platform" | "q" | "language" | "category"> & {
    compensation?: CampaignListQuery["compensation"];
  },
) {
  try {
    const [campaigns, facets] = await Promise.all([
      listPublicCampaigns(filters),
      getPublicCampaignFacets(),
    ]);
    return { campaigns, facets, unavailable: false as const };
  } catch (error) {
    if (!isTransientDatabaseConnectionError(error)) throw error;
    return {
      campaigns: [],
      facets: { categories: [], languages: [] },
      unavailable: true as const,
    };
  }
}

export async function getPublicCampaignDetails(id: string, creatorId?: string) {
  const submissionsPromise = creatorId
    ? prisma.submission.findMany({
        where: { campaignId: id, userId: creatorId },
        orderBy: { submittedAt: "desc" },
        select: {
          id: true,
          status: true,
          postUrl: true,
          rejectionReason: true,
          submittedAt: true,
          finalViews: true,
          payoutSantim: true,
        },
      })
    : Promise.resolve(undefined);

  const [campaign, mySubmissions, topClips, submissionStats] = await Promise.all([
    prisma.campaign.findFirst({
      where: {
        id,
        status: { in: [CampaignStatus.LIVE, CampaignStatus.SETTLING, CampaignStatus.CLOSED] },
      },
      select: publicCampaignDetailSelect,
    }),
    submissionsPromise,
    prisma.submission.findMany({
      where: {
        campaignId: id,
        status: { in: ["APPROVED", "SETTLED"] },
      },
      orderBy: [{ finalViews: "desc" }, { latestViews: "desc" }, { baselineViews: "desc" }],
      take: 4,
      select: {
        id: true,
        platform: true,
        postUrl: true,
        baselineViews: true,
        latestViews: true,
        finalViews: true,
      },
    }),
    prisma.submission.groupBy({
      by: ["userId"],
      where: {
        campaignId: id,
        status: { not: "REJECTED" },
      },
      _count: { _all: true },
    }),
  ]);
  if (!campaign) return null;

  const availableCampaign = withRemainingBudget(campaign);

  const creatorCount = submissionStats.length;
  const postCount = submissionStats.reduce((sum, row) => sum + row._count._all, 0);

  return {
    ...availableCampaign,
    creatorCount,
    postCount,
    topClips,
    ...(creatorId ? { mySubmissions } : {}),
  };
}

export function campaignsForSection<T extends { isFeatured: boolean }>(
  campaigns: T[],
  section: CampaignListQuery["section"],
) {
  if (section === "featured") return campaigns.filter((campaign) => campaign.isFeatured);
  if (section === "new") return campaigns.slice(0, 12);
  return campaigns;
}