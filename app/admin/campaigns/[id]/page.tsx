import { CampaignManagement } from "@/components/admin/campaign-management";
import { connection } from "next/server";

// Allows this dynamic admin detail route to wait for pathname data used by the shared admin shell.
export const instant = false;

export default async function AdminCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  return <CampaignManagement campaignId={id} />;
}
