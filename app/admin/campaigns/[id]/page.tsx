import { CampaignManagement } from "@/components/admin/campaign-management";
// Reads the runtime TRUSTED_MANUAL_TRANSFER_ENABLED setting to gate the enhanced proof verification UI.
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { BrandWalletTopUpsQueue } from "@/components/admin/brand-wallet-top-ups-queue";

// Allows this dynamic admin detail route to wait for pathname data used by the shared admin shell.
export const instant = false;

export default async function AdminCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [{ id }, trustedManualTransferEnabled] = await Promise.all([
    params,
    isFeatureEnabled(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED),
  ]);
  // Opens one combined review workspace while a linked bank top-up is waiting for admin review.
  const pendingWalletTopUp = trustedManualTransferEnabled
    ? await prisma.brandWalletTopUp.findFirst({
        where: { campaignId: id, status: { in: ["SUBMITTED", "NEEDS_CLARIFICATION"] } },
        select: { id: true },
      })
    : null;
  if (pendingWalletTopUp) return <BrandWalletTopUpsQueue campaignId={id} />;
  return (
    <CampaignManagement
      campaignId={id}
      trustedManualTransferEnabled={trustedManualTransferEnabled}
    />
  );
}

