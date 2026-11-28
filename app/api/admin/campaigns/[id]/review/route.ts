import { NextResponse } from "next/server";
import { reviewAdminCampaign, reviewCampaignSchema } from "@/lib/admin/campaigns";
import { campaignErrorResponse, parseJsonRequest, requireAdminApi } from "@/lib/admin/http";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const parsed = await parseJsonRequest(request, reviewCampaignSchema);
  if (!parsed.success) return parsed.response;

  try {
    const { id } = await context.params;
    const campaign = await reviewAdminCampaign(id, parsed.data, auth.session.userId);
    return NextResponse.json({ campaign });
  } catch (error) {
    return campaignErrorResponse(error);
  }
}