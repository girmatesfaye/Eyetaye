export interface BrandUnfundedAccessState {
  unfundedCampaignCredits: number;
  unfundedAccessExpiresAt: Date | null;
}

export function hasActiveUnfundedAccess(
  brand: BrandUnfundedAccessState,
  now: Date = new Date(),
): boolean {
  if (brand.unfundedCampaignCredits <= 0) {
    return false;
  }
  if (brand.unfundedAccessExpiresAt === null) {
    return true;
  }
  return brand.unfundedAccessExpiresAt.getTime() > now.getTime();
}
