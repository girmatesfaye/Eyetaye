import { NextResponse } from "next/server";
import { reviewAdminCampaign, reviewCampaignSchema } from "@/lib/admin/campaigns";
import { campaignErrorResponse, parseJsonRequest, requireAdminApi } from "@/lib/admin/http";
import { enqueueTelegramCampaignBroadcast } from "@/lib/telegram/enqueue";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const parsed = await parseJsonRequest(request, reviewCampaignSchema);
  if (!parsed.success) return parsed.response;

  try {
    const { id } = await context.params;
    const campaign = await reviewAdminCampaign(id, parsed.data, auth.session.userId);
    let jobId: string | null = null;
    if (campaign.status === "LIVE") {
      try {
        jobId = await enqueueTelegramCampaignBroadcast(campaign.id);
      } catch {
        return NextResponse.json({ error: "Campaign is live, but creator alerts could not be queued. Retry the review action." }, { status: 503 });
      }
    }
    return NextResponse.json({ campaign, jobId });
  } catch (error) {
    return campaignErrorResponse(error);
  }
}
