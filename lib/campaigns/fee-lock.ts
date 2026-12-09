// Pure campaign service-fee locking rules shared by brand, admin, and lifecycle tests.
import type { BrandServiceFeePercent } from "@/lib/system-settings-shared";

export interface CampaignFeeLockState {
  status: string;
  reviewStatus: string;
  hasExistingFunding: boolean;
}

/**
 * Returns true once a campaign has moved beyond an unsubmitted, unfunded DRAFT
 * (submitted for review, funded via deposit/credit, or published/live/closed).
 */
export function isCampaignFeeLocked(state: CampaignFeeLockState): boolean {
  return (
    state.status !== "DRAFT" ||
    state.reviewStatus !== "DRAFT" ||
    state.hasExistingFunding
  );
}

/**
 * Resolves the authoritative platformFeePercent when a campaign transitions
 * through submission, funding, or direct admin publish. Already-locked campaigns
 * always preserve their existing snapshot.
 */
export function resolveCampaignFeeOnLockEvent(
  state: CampaignFeeLockState & { currentFeePercent: number },
  liveSettingFeePercent: BrandServiceFeePercent,
): { platformFeePercent: number; didLockNow: boolean } {
  if (isCampaignFeeLocked(state)) {
    return {
      platformFeePercent: state.currentFeePercent,
      didLockNow: false,
    };
  }

  return {
    platformFeePercent: liveSettingFeePercent,
    didLockNow: true,
  };
}

