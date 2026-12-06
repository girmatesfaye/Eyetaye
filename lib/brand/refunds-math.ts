// Pure math helpers for calculating brand refund fees, net payouts, and 14-day auto-credit eligibility.

export const JAMI_REFUND_FEE_PCT = 7;
export const AUTO_CREDIT_FALLBACK_DAYS = 14;

export type BrandFundingMethod = "JAMI" | "BANK" | "CREDIT";

export interface RefundBreakdown {
  grossSantim: number;
  feeSantim: number;
  netSantim: number;
  feePct: number;
}

export function shouldAutoCreditLeftover(params: {
  closedAt: Date | null;
  now: Date;
  hasRefundRequest: boolean;
  alreadyCredited: boolean;
  fallbackDays?: number;
}): boolean {
  if (!params.closedAt || params.hasRefundRequest || params.alreadyCredited) {
    return false;
  }
  const fallbackDays = params.fallbackDays ?? AUTO_CREDIT_FALLBACK_DAYS;
  const eligibleAt = params.closedAt.getTime() + fallbackDays * 24 * 60 * 60 * 1000;
  return params.now.getTime() >= eligibleAt;
}

export function calculateRefundBreakdown(
  grossSantim: number,
  fundingMethod: BrandFundingMethod,
): RefundBreakdown {
  const safeGross = Math.max(0, Math.floor(grossSantim));
  if (fundingMethod === "JAMI") {
    const feeSantim = Math.round((safeGross * JAMI_REFUND_FEE_PCT) / 100);
    return {
      grossSantim: safeGross,
      feeSantim,
      netSantim: Math.max(0, safeGross - feeSantim),
      feePct: JAMI_REFUND_FEE_PCT,
    };
  }
  return {
    grossSantim: safeGross,
    feeSantim: 0,
    netSantim: safeGross,
    feePct: 0,
  };
}

