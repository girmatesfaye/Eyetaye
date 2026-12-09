export interface SettlementCampaignConfig {
  budgetSantim: number;
  platformFeePercent: number;
  flatFeeSantim: number;
  cpmSantim: number | null;
  minViews: number;
  capPerPostSantim: number | null;
  capPerCreatorSantim: number | null;
  minEtSharePct: number;
}

export interface SettlementSubmissionInput {
  id: string;
  userId: string;
  baselineViews: number | null;
  finalViews: number;
  etSharePct: number | null;
  approvedAt: Date | null;
  submittedAt?: Date;
}

export interface SettledSubmissionResult {
  id: string;
  userId: string;
  countableViews: number;
  finalViews: number;
  etSharePct: number | null;
  payoutSantim: number;
}

export interface CampaignSettlementResult {
  submissions: SettledSubmissionResult[];
  /** Sum of all creator payouts in santim. */
  totalCreatorPayoutSantim: number;
  /** Platform fee on settled creator payouts: Math.floor((totalCreatorPayoutSantim * r) / 100). */
  platformFeeSantim: number;
  /** Total deducted from brand deposit (totalCreatorPayoutSantim + platformFeeSantim). */
  totalSpentSantim: number;
  /** Unspent budget returned to the brand: Math.max(0, budgetSantim - totalSpentSantim). */
  brandRefundSantim: number;
  /** Maximum creator spend allowed so creator payouts + r% fee never exceed budgetSantim. */
  maxCreatorSpendSantim: number;
}

/**
 * Computes campaign-end settlement payouts using integer santim math.
 *
 * Fee & budget formula (consistent with the brand public report):
 * - Brand deposits `budgetSantim`, and campaign stores immutable `r = platformFeePercent`.
 * - Platform fee is `r%` of actual creator payouts: `Math.floor((totalCreatorPayoutSantim * r) / 100)`.
 * - To guarantee `totalCreatorPayoutSantim + platformFeeSantim <= budgetSantim` for all integer budgets,
 *   creator payouts are capped at `maxCreatorSpendSantim = Math.floor((budgetSantim * 100) / (100 + r))`.
 * - `totalSpentSantim = totalCreatorPayoutSantim + platformFeeSantim`.
 * - `brandRefundSantim = Math.max(0, budgetSantim - totalSpentSantim)`.
 */
export function computeCampaignSettlement(
  campaign: SettlementCampaignConfig,
  submissions: readonly SettlementSubmissionInput[],
): CampaignSettlementResult {
  const budgetSantim = Math.max(0, campaign.budgetSantim);
  const feePercent = Math.max(0, Math.floor(campaign.platformFeePercent));
  const maxCreatorSpendSantim = Math.floor((budgetSantim * 100) / (100 + feePercent));

  const ordered = [...submissions].sort((a, b) => {
    const aTime = a.approvedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const bTime = b.approvedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;

    const aSub = a.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const bSub = b.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    if (aSub !== bSub) return aSub - bSub;

    return a.id.localeCompare(b.id);
  });

  const creatorTotals = new Map<string, number>();
  let totalCreatorPayoutSantim = 0;

  const settledSubmissions: SettledSubmissionResult[] = ordered.map((submission) => {
    const countableViews = Math.max(0, submission.finalViews - (submission.baselineViews ?? 0));

    let payoutSantim = 0;
    const meetsMinViews = countableViews >= campaign.minViews;
    // Skip geo-share gating when provider analytics do not supply etSharePct (e.g. TikTok).
    const meetsEtShare =
      campaign.minEtSharePct <= 0 ||
      submission.etSharePct === null ||
      submission.etSharePct >= campaign.minEtSharePct;

    if (meetsMinViews && meetsEtShare) {
      const cpmPart = Math.floor((countableViews * (campaign.cpmSantim ?? 0)) / 1000);
      let raw = Math.max(0, campaign.flatFeeSantim) + cpmPart;

      if (campaign.capPerPostSantim !== null) {
        raw = Math.min(raw, Math.max(0, campaign.capPerPostSantim));
      }

      if (campaign.capPerCreatorSantim !== null) {
        const creatorAllocated = creatorTotals.get(submission.userId) ?? 0;
        const remainingCreatorCap = Math.max(0, campaign.capPerCreatorSantim - creatorAllocated);
        raw = Math.min(raw, remainingCreatorCap);
      }

      const remainingBudget = Math.max(0, maxCreatorSpendSantim - totalCreatorPayoutSantim);
      payoutSantim = Math.min(raw, remainingBudget);
    }

    if (payoutSantim > 0) {
      creatorTotals.set(submission.userId, (creatorTotals.get(submission.userId) ?? 0) + payoutSantim);
      totalCreatorPayoutSantim += payoutSantim;
    }

    return {
      id: submission.id,
      userId: submission.userId,
      countableViews,
      finalViews: submission.finalViews,
      etSharePct: submission.etSharePct,
      payoutSantim,
    };
  });

  const platformFeeSantim = Math.floor((totalCreatorPayoutSantim * feePercent) / 100);
  const totalSpentSantim = totalCreatorPayoutSantim + platformFeeSantim;
  const brandRefundSantim = Math.max(0, budgetSantim - totalSpentSantim);

  return {
    submissions: settledSubmissions,
    totalCreatorPayoutSantim,
    platformFeeSantim,
    totalSpentSantim,
    brandRefundSantim,
    maxCreatorSpendSantim,
  };
}

