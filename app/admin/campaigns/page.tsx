import { CampaignManagement } from "@/components/admin/campaign-management";
import { connection } from "next/server";
// Reads the runtime TRUSTED_MANUAL_TRANSFER_ENABLED setting to gate the enhanced proof verification UI.
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";

// System settings are runtime values, so this page must render per request.
export const instant = false;

export default async function AdminCampaignsPage() {
  await connection();
  const trustedManualTransferEnabled = await isFeatureEnabled(
    SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED,
  );
  return (
    <CampaignManagement
      trustedManualTransferEnabled={trustedManualTransferEnabled}
    />
  );
}
