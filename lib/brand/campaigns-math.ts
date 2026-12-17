import type {
  CampaignFundingMode,
  CampaignReviewStatus,
  CampaignStatus,
  LedgerEntryType,
  SubmissionStatus,
} from "@prisma/client";

export type BrandCampaignLifecycleStage =
  | "DRAFT"
  | "SUBMITTED"
  | "CHANGES_REQUESTED"
  | "REJECTED"
  | "AWAITING_DEPOSIT"
  | "LIVE"
  | "SETTLING"
  | "CLOSED";

export interface BrandLedgerRow {
  entryType: LedgerEntryType;
  amountSantim: number;
  depositRefCode: string | null;
}

export interface BrandSubmissionRow {
  userId: string;
  status: SubmissionStatus;
  baselineViews: number | null;
  finalViews: number | null;
}

export function deriveBrandCampaignStage(
  status: CampaignStatus,
  reviewStatus: CampaignReviewStatus,
  fundingMode: CampaignFundingMode = "PREPAID",
): BrandCampaignLifecycleStage {
  if (status === "CLOSED") return "CLOSED";
  if (status === "SETTLING") return "SETTLING";
  if (status === "LIVE") return "LIVE";
  if (reviewStatus === "REJECTED") return "REJECTED";
  if (reviewStatus === "APPROVED") {
    return fundingMode === "UNFUNDED" ? "LIVE" : "AWAITING_DEPOSIT";
  }
  if (reviewStatus === "CHANGES_REQUESTED") return "CHANGES_REQUESTED";
  if (reviewStatus === "SUBMITTED") return "SUBMITTED";
  return "DRAFT";
}

export function canBrandEditCampaign(
  status: CampaignStatus,
  reviewStatus: CampaignReviewStatus,
): boolean {
  return status === "DRAFT" && (reviewStatus === "DRAFT" || reviewStatus === "CHANGES_REQUESTED");
}

export function canBrandSubmitCampaign(
  status: CampaignStatus,
  reviewStatus: CampaignReviewStatus,
): boolean {
  return canBrandEditCampaign(status, reviewStatus);
}

export function computeBrandCampaignFinancials(
  budgetSantim: number,
  depositRefCode: string,
  ledgerEntries: readonly BrandLedgerRow[],
  status: CampaignStatus,
) {
  let verifiedFundingSantim = 0;
  let creatorPayoutsSantim = 0;
  let platformFeeSantim = 0;
  let brandRefundSantim = 0;
  let hasMatchingDeposit = false;

  for (const entry of ledgerEntries) {
    if (entry.entryType === "BRAND_DEPOSIT") {
      verifiedFundingSantim += entry.amountSantim;
      if (entry.depositRefCode === depositRefCode && entry.amountSantim === budgetSantim) {
        hasMatchingDeposit = true;
      }
    } else if (entry.entryType === "BRAND_CREDIT" && entry.amountSantim < 0) {
      verifiedFundingSantim += Math.abs(entry.amountSantim);
    } else if (entry.entryType === "CREATOR_EARNING") {
      creatorPayoutsSantim += entry.amountSantim;
    } else if (entry.entryType === "PLATFORM_FEE") {
      platformFeeSantim += entry.amountSantim;
    } else if (entry.entryType === "BRAND_REFUND") {
      brandRefundSantim += Math.abs(entry.amountSantim);
    }
  }

  return {
    verifiedFundingSantim,
    depositVerified: hasMatchingDeposit || verifiedFundingSantim >= budgetSantim,
    creatorPayoutsSantim,
    platformFeeSantim,
    brandRefundSantim: status === "CLOSED" ? brandRefundSantim : null,
    totalSettledSpendSantim: creatorPayoutsSantim + platformFeeSantim,
  };
}

export function isApprovedSubmissionStatus(status: SubmissionStatus): boolean {
  return status === "APPROVED" || status === "SETTLED";
}

export function computeSubmissionVerifiedViews(
  submission: Pick<BrandSubmissionRow, "status" | "baselineViews" | "finalViews">,
): number {
  if (!isApprovedSubmissionStatus(submission.status) || submission.finalViews === null) {
    return 0;
  }
  return Math.max(0, submission.finalViews - (submission.baselineViews ?? 0));
}

export function computeBrandSubmissionMetrics(submissions: readonly BrandSubmissionRow[]) {
  const activeCreators = new Set<string>();
  let totalSubmissions = 0;
  let approvedSubmissions = 0;
  let verifiedViews = 0;

  for (const sub of submissions) {
    totalSubmissions += 1;
    if (isApprovedSubmissionStatus(sub.status)) {
      approvedSubmissions += 1;
      activeCreators.add(sub.userId);
      verifiedViews += computeSubmissionVerifiedViews(sub);
    }
  }

  return {
    totalSubmissions,
    approvedSubmissions,
    activeCreators: activeCreators.size,
    verifiedViews,
  };
}

