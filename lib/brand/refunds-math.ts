// Pure math helpers for brand credit leftover auto-credit eligibility.

export type BrandFundingMethod = "JAMI" | "BANK" | "CREDIT";

export function shouldAutoCreditLeftover(params: {
  closedAt: Date | null;
  alreadyCredited: boolean;
}): boolean {
  return Boolean(params.closedAt) && !params.alreadyCredited;
}

