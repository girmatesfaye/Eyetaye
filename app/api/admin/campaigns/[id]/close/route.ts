import { NextResponse } from "next/server";
import { closeAdminCampaign } from "@/lib/admin/campaigns";
import { campaignErrorResponse, requireAdminApi } from "@/lib/admin/http";
import { getQueue, type SettleCampaignPayload } from "@/lib/queue";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  let campaign;
  try {
    const { id } = await context.params;
    campaign = await closeAdminCampaign(id);
  } catch (error) {
    return campaignErrorResponse(error);
  }

  try {
    const boss = await getQueue();
    const jobId = await boss.send("settle-campaign", {
      campaignId: campaign.id,
    } satisfies SettleCampaignPayload);
    return NextResponse.json({ campaign, jobId });
  } catch {
    return NextResponse.json(
      { error: "Campaign is marked settling, but the settlement job could not be queued. Retry close to try again." },
      { status: 503 },
    );
  }
}

