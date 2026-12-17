import { CampaignManagement } from "@/components/admin/campaign-management";
import { connection } from "next/server";

// System settings are runtime values, so this page must render per request.
export const instant = false;

export default async function AdminCampaignsPage() {
  await connection();
  return <CampaignManagement />;
}
