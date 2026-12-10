import "server-only";

import { Prisma, type SocialPlatform } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthorizedBrandIds } from "@/lib/brand/campaigns";
import {
  type BrandCreatorsQuery,
  type BrandCreatorsResponse,
} from "@/lib/brand/creators-math";
import {
  listBrandCreatorsWithDeps,
  type BrandCreatorsServiceDeps,
} from "@/lib/brand/creators-service";

export {
  aggregateBrandCreators,
  brandCreatorsQuerySchema,
  buildBrandCreatorRosterRows,
  type BrandCreatorCampaignOption,
  type BrandCreatorHandleDTO,
  type BrandCreatorRosterItem,
  type BrandCreatorsQuery,
  type BrandCreatorsResponse,
  type BrandCreatorsSummary,
} from "@/lib/brand/creators-math";

interface SummaryQueryRow {
  uniqueCreators: number;
  totalSubmissions: number;
  verifiedViews: bigint | number;
}

interface PageAggregateQueryRow {
  creatorId: string;
  campaignCount: number;
  totalSubmissions: number;
  approvedSubmissions: number;
  verifiedViews: bigint | number;
  latestSubmittedAt: Date;
  platforms: string[];
}

function buildSubmissionWhereSql(
  brandIds: string[],
  filters: { campaignId?: string; platform?: SocialPlatform },
): Prisma.Sql {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`c."brandId" IN (${Prisma.join(brandIds)})`,
  ];

  if (filters.campaignId) {
    conditions.push(Prisma.sql`s."campaignId" = ${filters.campaignId}`);
  }
  if (filters.platform) {
    conditions.push(Prisma.sql`s."platform" = ${filters.platform}::"SocialPlatform"`);
  }

  return Prisma.join(conditions, " AND ");
}

const defaultDeps: BrandCreatorsServiceDeps = {
  getAuthorizedBrandIds,
  async getBrandCampaigns(brandIds) {
    return prisma.campaign.findMany({
      where: { brandId: { in: brandIds } },
      orderBy: [{ createdAt: "desc" }],
      select: { id: true, title: true },
    });
  },
  async getRosterSummary(brandIds, filters) {
    const whereSql = buildSubmissionWhereSql(brandIds, filters);
    const [row] = await prisma.$queryRaw<SummaryQueryRow[]>(Prisma.sql`
      SELECT
        COUNT(DISTINCT s."userId")::int AS "uniqueCreators",
        COUNT(*)::int AS "totalSubmissions",
        COALESCE(
          SUM(
            CASE
              WHEN s."status" IN ('APPROVED', 'SETTLED') AND s."finalViews" IS NOT NULL
              THEN GREATEST(0, s."finalViews" - COALESCE(s."baselineViews", 0))
              ELSE 0
            END
          ),
          0
        )::bigint AS "verifiedViews"
      FROM "Submission" s
      INNER JOIN "Campaign" c ON c."id" = s."campaignId"
      WHERE ${whereSql}
    `);

    return {
      uniqueCreators: Number(row?.uniqueCreators ?? 0),
      totalSubmissions: Number(row?.totalSubmissions ?? 0),
      verifiedViews: Number(row?.verifiedViews ?? 0),
    };
  },
  async getRosterPage(brandIds, filters) {
    const whereSql = buildSubmissionWhereSql(brandIds, filters);
    const orderBySql =
      filters.sort === "latestActivity"
        ? Prisma.sql`MAX(s."submittedAt") DESC, "verifiedViews" DESC, s."userId" ASC`
        : Prisma.sql`"verifiedViews" DESC, MAX(s."submittedAt") DESC, s."userId" ASC`;
    const offset = (filters.page - 1) * filters.pageSize;

    const rows = await prisma.$queryRaw<PageAggregateQueryRow[]>(Prisma.sql`
      SELECT
        s."userId" AS "creatorId",
        COUNT(DISTINCT s."campaignId")::int AS "campaignCount",
        COUNT(*)::int AS "totalSubmissions",
        COUNT(*) FILTER (WHERE s."status" IN ('APPROVED', 'SETTLED'))::int AS "approvedSubmissions",
        COALESCE(
          SUM(
            CASE
              WHEN s."status" IN ('APPROVED', 'SETTLED') AND s."finalViews" IS NOT NULL
              THEN GREATEST(0, s."finalViews" - COALESCE(s."baselineViews", 0))
              ELSE 0
            END
          ),
          0
        )::bigint AS "verifiedViews",
        MAX(s."submittedAt") AS "latestSubmittedAt",
        ARRAY_AGG(DISTINCT s."platform"::text) AS "platforms"
      FROM "Submission" s
      INNER JOIN "Campaign" c ON c."id" = s."campaignId"
      WHERE ${whereSql}
      GROUP BY s."userId"
      ORDER BY ${orderBySql}
      LIMIT ${filters.pageSize}
      OFFSET ${offset}
    `);

    return rows.map((row) => ({
      creatorId: row.creatorId,
      campaignCount: Number(row.campaignCount),
      totalSubmissions: Number(row.totalSubmissions),
      approvedSubmissions: Number(row.approvedSubmissions),
      verifiedViews: Number(row.verifiedViews),
      latestSubmittedAt: row.latestSubmittedAt,
      platforms: row.platforms as SocialPlatform[],
    }));
  },
  async getPageCreatorIdentities(creatorIds) {
    return prisma.user.findMany({
      where: { id: { in: creatorIds } },
      select: {
        id: true,
        name: true,
        username: true,
      },
    });
  },
  async getPageCreatorHandles(creatorIds, brandIds, filters) {
    return prisma.submission.findMany({
      where: {
        userId: { in: creatorIds },
        campaign: { brandId: { in: brandIds } },
        ...(filters.campaignId ? { campaignId: filters.campaignId } : {}),
        ...(filters.platform ? { platform: filters.platform } : {}),
      },
      distinct: ["userId", "socialAccountId"],
      select: {
        userId: true,
        socialAccount: {
          select: {
            platform: true,
            handle: true,
          },
        },
      },
    });
  },
};

export async function listBrandCreators(
  userId: string,
  filters: Partial<BrandCreatorsQuery> = {},
): Promise<BrandCreatorsResponse> {
  return listBrandCreatorsWithDeps(userId, filters, defaultDeps);
}
