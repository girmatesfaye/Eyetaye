import { NextResponse } from "next/server";
import { publishAdminCampaign } from "@/lib/admin/campaigns";
import { enqueueTelegramCampaignBroadcast } from "@/lib/telegram/enqueue";
import { campaignErrorResponse, requireAdminApi } from "@/lib/admin/http";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  let campaign;
  try {
    const { id } = await context.params;
    campaign = await publishAdminCampaign(id);
  } catch (error) {
    return campaignErrorResponse(error);
  }

  try {
    const jobId = await enqueueTelegramCampaignBroadcast(campaign.id);
    return NextResponse.json({ campaign, jobId });
  } catch {
    return NextResponse.json(
      { error: "Campaign is live, but the creator alert could not be queued. Retry publish to try again." },
      { status: 503 },
    );
  }
}