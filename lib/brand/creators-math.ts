import type { SocialPlatform, SubmissionStatus } from "@prisma/client";
import { z } from "zod";
import {
  computeSubmissionVerifiedViews,
  isApprovedSubmissionStatus,
} from "@/lib/brand/campaigns-math";

export const brandCreatorsQuerySchema = z.object({
  campaignId: z.string().trim().min(1).max(100).optional(),
  platform: z.enum(["TIKTOK", "INSTAGRAM", "YOUTUBE"]).optional(),
  sort: z.enum(["verifiedViews", "latestActivity"]).default("verifiedViews"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(25),
});

export type BrandCreatorsQuery = z.infer<typeof brandCreatorsQuerySchema>;

export interface BrandCreatorHandleDTO {
  platform: SocialPlatform;
  handle: string;
}

export interface BrandCreatorRosterItem {
  creatorId: string;
  displayName: string;
  username: string | null;
  profileHref: string | null;
  platforms: SocialPlatform[];
  handles: BrandCreatorHandleDTO[];
  campaignCount: number;
  totalSubmissions: number;
  approvedSubmissions: number;
  verifiedViews: number;
  latestSubmittedAt: string;
}

export interface BrandCreatorsSummary {
  uniqueCreators: number;
  totalSubmissions: number;
  verifiedViews: number;
}

export interface BrandCreatorCampaignOption {
  id: string;
  title: string;
}

export interface BrandCreatorsResponse {
  creators: BrandCreatorRosterItem[];
  summary: BrandCreatorsSummary;
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  campaigns: BrandCreatorCampaignOption[];
}

export interface BrandCreatorSubmissionInput {
  userId: string;
  campaignId: string;
  platform: SocialPlatform;
  status: SubmissionStatus;
  baselineViews: number | null;
  finalViews: number | null;
  submittedAt: Date;
  user: {
    id: string;
    name: string | null;
    username: string | null;
  };
  socialAccount: {
    platform: SocialPlatform;
    handle: string;
  };
}

const PLATFORM_ORDER: Record<SocialPlatform, number> = {
  TIKTOK: 0,
  INSTAGRAM: 1,
  YOUTUBE: 2,
};

const SAFE_HANDLE_RE = /^[a-zA-Z0-9._-]{1,64}$/;

function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "");
}

function buildSafeProfileHref(handles: readonly BrandCreatorHandleDTO[]): string | null {
  for (const item of handles) {
    const clean = normalizeHandle(item.handle);
    if (SAFE_HANDLE_RE.test(clean)) {
      return `/u/${encodeURIComponent(clean)}`;
    }
  }
  return null;
}

export interface BrandCreatorPageAggregateRow {
  creatorId: string;
  campaignCount: number;
  totalSubmissions: number;
  approvedSubmissions: number;
  verifiedViews: number | bigint;
  latestSubmittedAt: Date;
  platforms: SocialPlatform[];
}

export interface BrandCreatorIdentityRow {
  id: string;
  name: string | null;
  username: string | null;
}

export interface BrandCreatorPageHandleRow {
  userId: string;
  socialAccount: {
    platform: SocialPlatform;
    handle: string;
  };
}

export function buildBrandCreatorRosterRows(
  pageRows: readonly BrandCreatorPageAggregateRow[],
  users: readonly BrandCreatorIdentityRow[],
  handleRows: readonly BrandCreatorPageHandleRow[],
): BrandCreatorRosterItem[] {
  const userById = new Map(users.map((u) => [u.id, u]));
  const handlesByUserId = new Map<string, Map<string, BrandCreatorHandleDTO>>();

  for (const row of handleRows) {
    const cleanHandle = normalizeHandle(row.socialAccount.handle);
    if (!cleanHandle) continue;

    let map = handlesByUserId.get(row.userId);
    if (!map) {
      map = new Map<string, BrandCreatorHandleDTO>();
      handlesByUserId.set(row.userId, map);
    }

    const key = `${row.socialAccount.platform}:${cleanHandle.toLowerCase()}`;
    if (!map.has(key)) {
      map.set(key, {
        platform: row.socialAccount.platform,
        handle: `@${cleanHandle}`,
      });
    }
  }

  return pageRows.map((row) => {
    const user = userById.get(row.creatorId);
    const platforms = Array.from(new Set(row.platforms)).sort(
      (a, b) => PLATFORM_ORDER[a] - PLATFORM_ORDER[b],
    );
    const handles = Array.from(handlesByUserId.get(row.creatorId)?.values() ?? []).sort(
      (a, b) => {
        const pDiff = PLATFORM_ORDER[a.platform] - PLATFORM_ORDER[b.platform];
        return pDiff !== 0 ? pDiff : a.handle.localeCompare(b.handle);
      },
    );

    const cleanUsername = user?.username ? normalizeHandle(user.username) : null;
    const displayName =
      user?.name?.trim() ||
      (cleanUsername ? `@${cleanUsername}` : null) ||
      handles[0]?.handle ||
      "Creator";

    return {
      creatorId: row.creatorId,
      displayName,
      username: cleanUsername || null,
      profileHref: buildSafeProfileHref(handles),
      platforms,
      handles,
      campaignCount: Number(row.campaignCount),
      totalSubmissions: Number(row.totalSubmissions),
      approvedSubmissions: Number(row.approvedSubmissions),
      verifiedViews: Number(row.verifiedViews),
      latestSubmittedAt: row.latestSubmittedAt.toISOString(),
    };
  });
}

interface CreatorAccumulator {
  creatorId: string;
  name: string | null;
  username: string | null;
  campaignIds: Set<string>;
  platforms: Set<SocialPlatform>;
  handlesMap: Map<string, BrandCreatorHandleDTO>;
  totalSubmissions: number;
  approvedSubmissions: number;
  verifiedViews: number;
  latestSubmittedAt: Date;
}

export function aggregateBrandCreators(
  submissions: readonly BrandCreatorSubmissionInput[],
  options: {
    sort: "verifiedViews" | "latestActivity";
    page: number;
    pageSize: number;
  },
): {
  creators: BrandCreatorRosterItem[];
  summary: BrandCreatorsSummary;
  pagination: BrandCreatorsResponse["pagination"];
} {
  const byCreator = new Map<string, CreatorAccumulator>();

  for (const sub of submissions) {
    let acc = byCreator.get(sub.userId);
    if (!acc) {
      acc = {
        creatorId: sub.user.id,
        name: sub.user.name,
        username: sub.user.username,
        campaignIds: new Set<string>(),
        platforms: new Set<SocialPlatform>(),
        handlesMap: new Map<string, BrandCreatorHandleDTO>(),
        totalSubmissions: 0,
        approvedSubmissions: 0,
        verifiedViews: 0,
        latestSubmittedAt: sub.submittedAt,
      };
      byCreator.set(sub.userId, acc);
    }

    acc.campaignIds.add(sub.campaignId);
    acc.platforms.add(sub.platform);

    const cleanHandle = normalizeHandle(sub.socialAccount.handle);
    if (cleanHandle) {
      const handleKey = `${sub.socialAccount.platform}:${cleanHandle.toLowerCase()}`;
      if (!acc.handlesMap.has(handleKey)) {
        acc.handlesMap.set(handleKey, {
          platform: sub.socialAccount.platform,
          handle: `@${cleanHandle}`,
        });
      }
    }

    acc.totalSubmissions += 1;
    if (isApprovedSubmissionStatus(sub.status)) {
      acc.approvedSubmissions += 1;
    }
    acc.verifiedViews += computeSubmissionVerifiedViews(sub);
    if (sub.submittedAt.getTime() > acc.latestSubmittedAt.getTime()) {
      acc.latestSubmittedAt = sub.submittedAt;
    }
  }

  let totalSubmissionsSummary = 0;
  let totalVerifiedViewsSummary = 0;

  const allRows: BrandCreatorRosterItem[] = [];
  for (const acc of byCreator.values()) {
    totalSubmissionsSummary += acc.totalSubmissions;
    totalVerifiedViewsSummary += acc.verifiedViews;

    const platforms = Array.from(acc.platforms).sort(
      (a, b) => PLATFORM_ORDER[a] - PLATFORM_ORDER[b],
    );
    const handles = Array.from(acc.handlesMap.values()).sort((a, b) => {
      const pDiff = PLATFORM_ORDER[a.platform] - PLATFORM_ORDER[b.platform];
      return pDiff !== 0 ? pDiff : a.handle.localeCompare(b.handle);
    });

    const cleanUsername = acc.username ? normalizeHandle(acc.username) : null;
    const displayName =
      acc.name?.trim() ||
      (cleanUsername ? `@${cleanUsername}` : null) ||
      handles[0]?.handle ||
      "Creator";

    allRows.push({
      creatorId: acc.creatorId,
      displayName,
      username: cleanUsername || null,
      profileHref: buildSafeProfileHref(handles),
      platforms,
      handles,
      campaignCount: acc.campaignIds.size,
      totalSubmissions: acc.totalSubmissions,
      approvedSubmissions: acc.approvedSubmissions,
      verifiedViews: acc.verifiedViews,
      latestSubmittedAt: acc.latestSubmittedAt.toISOString(),
    });
  }

  allRows.sort((a, b) => {
    if (options.sort === "latestActivity") {
      const timeDiff =
        new Date(b.latestSubmittedAt).getTime() - new Date(a.latestSubmittedAt).getTime();
      if (timeDiff !== 0) return timeDiff;
      if (b.verifiedViews !== a.verifiedViews) return b.verifiedViews - a.verifiedViews;
      return a.creatorId.localeCompare(b.creatorId);
    }

    if (b.verifiedViews !== a.verifiedViews) return b.verifiedViews - a.verifiedViews;
    const timeDiff =
      new Date(b.latestSubmittedAt).getTime() - new Date(a.latestSubmittedAt).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.creatorId.localeCompare(b.creatorId);
  });

  const totalItems = allRows.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / options.pageSize);
  const offset = (options.page - 1) * options.pageSize;
  const creators = allRows.slice(offset, offset + options.pageSize);

  return {
    creators,
    summary: {
      uniqueCreators: totalItems,
      totalSubmissions: totalSubmissionsSummary,
      verifiedViews: totalVerifiedViewsSummary,
    },
    pagination: {
      page: options.page,
      pageSize: options.pageSize,
      totalItems,
      totalPages,
    },
  };
}

