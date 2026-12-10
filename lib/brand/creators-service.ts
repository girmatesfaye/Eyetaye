import type { SocialPlatform } from "@prisma/client";
import {
  brandCreatorsQuerySchema,
  buildBrandCreatorRosterRows,
  type BrandCreatorCampaignOption,
  type BrandCreatorIdentityRow,
  type BrandCreatorPageAggregateRow,
  type BrandCreatorPageHandleRow,
  type BrandCreatorsQuery,
  type BrandCreatorsResponse,
  type BrandCreatorsSummary,
} from "@/lib/brand/creators-math";

export interface BrandCreatorsServiceDeps {
  getAuthorizedBrandIds: (userId: string) => Promise<string[]>;
  getBrandCampaigns: (brandIds: string[]) => Promise<BrandCreatorCampaignOption[]>;
  getRosterSummary: (
    brandIds: string[],
    filters: { campaignId?: string; platform?: SocialPlatform },
  ) => Promise<BrandCreatorsSummary>;
  getRosterPage: (
    brandIds: string[],
    filters: BrandCreatorsQuery,
  ) => Promise<BrandCreatorPageAggregateRow[]>;
  getPageCreatorIdentities: (creatorIds: string[]) => Promise<BrandCreatorIdentityRow[]>;
  getPageCreatorHandles: (
    creatorIds: string[],
    brandIds: string[],
    filters: { campaignId?: string; platform?: SocialPlatform },
  ) => Promise<BrandCreatorPageHandleRow[]>;
}

export async function listBrandCreatorsWithDeps(
  userId: string,
  filters: Partial<BrandCreatorsQuery>,
  deps: BrandCreatorsServiceDeps,
): Promise<BrandCreatorsResponse> {
  const parsed = brandCreatorsQuerySchema.parse(filters);
  const brandIds = await deps.getAuthorizedBrandIds(userId);

  if (brandIds.length === 0) {
    return {
      creators: [],
      summary: { uniqueCreators: 0, totalSubmissions: 0, verifiedViews: 0 },
      pagination: {
        page: parsed.page,
        pageSize: parsed.pageSize,
        totalItems: 0,
        totalPages: 0,
      },
      campaigns: [],
    };
  }

  const campaigns = await deps.getBrandCampaigns(brandIds);

  // Out-of-scope campaignId returns an empty roster without disclosing whether the campaign exists.
  if (parsed.campaignId && !campaigns.some((c) => c.id === parsed.campaignId)) {
    return {
      creators: [],
      summary: { uniqueCreators: 0, totalSubmissions: 0, verifiedViews: 0 },
      pagination: {
        page: parsed.page,
        pageSize: parsed.pageSize,
        totalItems: 0,
        totalPages: 0,
      },
      campaigns,
    };
  }

  const scopeFilters = {
    campaignId: parsed.campaignId,
    platform: parsed.platform,
  };

  const [summary, pageRows] = await Promise.all([
    deps.getRosterSummary(brandIds, scopeFilters),
    deps.getRosterPage(brandIds, parsed),
  ]);

  const totalItems = summary.uniqueCreators;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / parsed.pageSize);

  if (pageRows.length === 0) {
    return {
      creators: [],
      summary,
      pagination: {
        page: parsed.page,
        pageSize: parsed.pageSize,
        totalItems,
        totalPages,
      },
      campaigns,
    };
  }

  const pageCreatorIds = pageRows.map((row) => row.creatorId);
  const [users, handleRows] = await Promise.all([
    deps.getPageCreatorIdentities(pageCreatorIds),
    deps.getPageCreatorHandles(pageCreatorIds, brandIds, scopeFilters),
  ]);

  const creators = buildBrandCreatorRosterRows(pageRows, users, handleRows);

  return {
    creators,
    summary,
    pagination: {
      page: parsed.page,
      pageSize: parsed.pageSize,
      totalItems,
      totalPages,
    },
    campaigns,
  };
}

