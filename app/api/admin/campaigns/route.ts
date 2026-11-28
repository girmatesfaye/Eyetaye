import { NextResponse } from "next/server";
import {
  createAdminCampaign,
  createCampaignSchema,
  listAdminBrands,
  listAdminCampaigns,
} from "@/lib/admin/campaigns";
import { campaignErrorResponse, parseJsonRequest, requireAdminApi } from "@/lib/admin/http";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const [campaigns, brands] = await Promise.all([listAdminCampaigns(), listAdminBrands()]);
  return NextResponse.json({ campaigns, brands }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const parsed = await parseJsonRequest(request, createCampaignSchema);
  if (!parsed.success) return parsed.response;

  try {
    const campaign = await createAdminCampaign(parsed.data, auth.session.userId);
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    return campaignErrorResponse(error);
  }
}