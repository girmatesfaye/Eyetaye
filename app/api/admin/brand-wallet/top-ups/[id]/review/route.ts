// Verifies top-up evidence and optionally approves and launches its linked campaign.
import { NextResponse } from "next/server";
import { reviewAdminBrandWalletTopUp, reviewBrandWalletTopUpSchema } from "@/lib/admin/brand-wallet-topups";
import { campaignErrorResponse, parseJsonRequest, requireAdminApi } from "@/lib/admin/http";
import { enqueueTelegramCampaignBroadcast } from "@/lib/telegram/enqueue";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;
  const parsed = await parseJsonRequest(request, reviewBrandWalletTopUpSchema);
  if (!parsed.success) return parsed.response;
  try {
    const { id } = await context.params;
    const result = await reviewAdminBrandWalletTopUp(id, parsed.data, auth.session.userId);
    let jobId: string | null = null;
    if (result.publishedCampaignId) {
      try {
        jobId = await enqueueTelegramCampaignBroadcast(result.publishedCampaignId);
      } catch {
        return NextResponse.json({ error: "Funding was verified, but creator alerts could not be queued. Retry the review action." }, { status: 503 });
      }
    }
    return NextResponse.json({ ...result, jobId });
  } catch (error) {
    return campaignErrorResponse(error);
  }
}
