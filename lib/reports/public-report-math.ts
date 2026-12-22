import type {
  CampaignFundingMode,
  CampaignStatus,
  CampaignType,
  LedgerEntryType,
  SocialPlatform,
  SubmissionStatus,
} from "@prisma/client";

export interface PublicReportLedgerEntry {
  entryType: LedgerEntryType;
  amountSantim: number;
}

export interface PublicReportSubmissionInput {
  id: string;
  userId: string;
  platform: SocialPlatform;
  handle: string;
  postUrl: string;
  status: SubmissionStatus;
  baselineViews: number | null;
  finalViews: number | null;
  payoutSantim: number | null;
  approvedAt: Date | null;
  submittedAt: Date;
}

export interface PublicReportTopClip {
  id: string;
  platform: SocialPlatform;
  handle: string;
  postUrl: string;
  verifiedViews: number;
  status: SubmissionStatus;
}

export interface PublicCampaignReport {
  campaign: {
    brandName: string;
    brandWebsite: string | null;
    brandLogoUrl?: string | null;
    title: string;
    type: CampaignType;
    fundingMode: CampaignFundingMode;
    status: CampaignStatus;
    platforms: SocialPlatform[];
    startsAt: string;
    endsAt: string;
    cpmSantim: number | null;
    flatFeeSantim: number;
    minViews: number;
  };
  metrics: {
    totalApprovedClips: number;
    activeCreators: number;
    totalVerifiedViews: number;
    budgetSantim: number;
    budgetSpentSantim: number;
    utilizationPct: number;
  };
  financials: {
    creatorPayoutsSantim: number;
    platformFeeSantim: number;
    platformFeePercent: number;
    unspentRefundSantim: number | null;
    depositedSantim: number;
    isSettled: boolean;
  };
  topClips: PublicReportTopClip[];
}

export function computeVerifiedViews(submission: {
  baselineViews: number | null;
  finalViews: number | null;
}): number {
  if (submission.finalViews === null) {
    return 0;
  }
  return Math.max(0, submission.finalViews - (submission.baselineViews ?? 0));
}

export function buildPublicCampaignReport(input: {
  brandName: string;
  brandWebsite: string | null;
  brandLogoUrl?: string | null;
  title: string;
  type: CampaignType;
  fundingMode?: CampaignFundingMode;
  status: CampaignStatus;
  platforms: SocialPlatform[];
  createdAt: Date;
  endsAt: Date;
  budgetSantim: number;
  spentSantim: number;
  platformFeePercent: number;
  cpmSantim: number | null;
  flatFeeSantim: number;
  minViews: number;
  submissions: readonly PublicReportSubmissionInput[];
  ledgerEntries: readonly PublicReportLedgerEntry[];
  topClipsLimit?: number;
}): PublicCampaignReport {
  const topClipsLimit = input.topClipsLimit ?? 12;

  const eligibleSubmissions = input.submissions.filter(
    (s) => s.status === "APPROVED" || s.status === "SETTLED",
  );

  const distinctCreators = new Set<string>();
  let totalVerifiedViews = 0;

  const clipsWithViews = eligibleSubmissions.map((submission) => {
    distinctCreators.add(submission.userId);
    const verifiedViews = computeVerifiedViews(submission);
    totalVerifiedViews += verifiedViews;

    return {
      id: submission.id,
      platform: submission.platform,
      handle: submission.handle,
      postUrl: submission.postUrl,
      verifiedViews,
      status: submission.status,
      payoutSantim: submission.payoutSantim ?? 0,
      sortTime: (submission.approvedAt ?? submission.submittedAt).getTime(),
    };
  });

  clipsWithViews.sort((a, b) => {
    if (b.verifiedViews !== a.verifiedViews) {
      return b.verifiedViews - a.verifiedViews;
    }
    if (b.payoutSantim !== a.payoutSantim) {
      return b.payoutSantim - a.payoutSantim;
    }
    if (a.sortTime !== b.sortTime) {
      return a.sortTime - b.sortTime;
    }
    return a.id.localeCompare(b.id);
  });

  const topClips: PublicReportTopClip[] = clipsWithViews
    .slice(0, topClipsLimit)
    .map(({ id, platform, handle, postUrl, verifiedViews, status }) => ({
      id,
      platform,
      handle,
      postUrl,
      verifiedViews,
      status,
    }));

  let creatorPayoutsSantim = 0;
  let platformFeeSantim = 0;
  let brandRefundSantim = 0;
  let depositedSantim = 0;
  let hasSettlementLedger = false;

  for (const entry of input.ledgerEntries) {
    if (entry.entryType === "CREATOR_EARNING") {
      creatorPayoutsSantim += entry.amountSantim;
      hasSettlementLedger = true;
    } else if (entry.entryType === "PLATFORM_FEE") {
      platformFeeSantim += entry.amountSantim;
      hasSettlementLedger = true;
    } else if (entry.entryType === "BRAND_REFUND") {
      // BRAND_REFUND is recorded as a negative santim amount in ledger_entries.
      brandRefundSantim += Math.abs(entry.amountSantim);
      hasSettlementLedger = true;
    } else if (entry.entryType === "BRAND_DEPOSIT") {
      depositedSantim += entry.amountSantim;
    } else if (entry.entryType === "BRAND_CREDIT" && entry.amountSantim < 0) {
      depositedSantim += Math.abs(entry.amountSantim);
    }
  }

  const isClosed = input.status === "CLOSED";
  const budgetSpentSantim =
    isClosed || hasSettlementLedger
      ? creatorPayoutsSantim + platformFeeSantim
      : Math.max(0, input.spentSantim);

  const budgetSantim = Math.max(0, input.budgetSantim);
  const utilizationPct =
    budgetSantim > 0
      ? Math.min(100, Math.round((budgetSpentSantim / budgetSantim) * 100))
      : 0;

  return {
    campaign: {
      brandName: input.brandName,
      brandWebsite: input.brandWebsite,
      brandLogoUrl: input.brandLogoUrl ?? null,
      title: input.title,
      type: input.type,
      fundingMode: input.fundingMode ?? "PREPAID",
      status: input.status,
      platforms: input.platforms,
      startsAt: input.createdAt.toISOString(),
      endsAt: input.endsAt.toISOString(),
      cpmSantim: input.cpmSantim,
      flatFeeSantim: input.flatFeeSantim,
      minViews: input.minViews,
    },
    metrics: {
      totalApprovedClips: eligibleSubmissions.length,
      activeCreators: distinctCreators.size,
      totalVerifiedViews,
      budgetSantim,
      budgetSpentSantim,
      utilizationPct,
    },
    financials: {
      creatorPayoutsSantim,
      platformFeeSantim,
      platformFeePercent: input.platformFeePercent,
      unspentRefundSantim: isClosed ? brandRefundSantim : null,
      depositedSantim: depositedSantim > 0 ? depositedSantim : budgetSantim,
      isSettled: isClosed,
    },
    topClips,
  };
}

