import { NextResponse } from "next/server";
import { getAdminCampaignById, updateAdminCampaign, updateCampaignSchema } from "@/lib/admin/campaigns";
import { campaignErrorResponse, parseJsonRequest, requireAdminApi } from "@/lib/admin/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const campaign = await getAdminCampaignById(id);
    return NextResponse.json({ campaign }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return campaignErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const parsed = await parseJsonRequest(request, updateCampaignSchema);
  if (!parsed.success) return parsed.response;

  try {
    const { id } = await context.params;
    const campaign = await updateAdminCampaign(id, parsed.data);
    return NextResponse.json({ campaign });
  } catch (error) {
    return campaignErrorResponse(error);
  }
}