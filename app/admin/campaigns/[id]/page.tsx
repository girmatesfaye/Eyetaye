import { CampaignManagement } from "@/components/admin/campaign-management";
// Reads the runtime TRUSTED_MANUAL_TRANSFER_ENABLED setting to gate the enhanced proof verification UI.
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";

export default async function AdminCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, trustedManualTransferEnabled] = await Promise.all([
    params,
    isFeatureEnabled(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED),
  ]);
  return (
    <CampaignManagement
      campaignId={id}
      trustedManualTransferEnabled={trustedManualTransferEnabled}
    />
  );
}

