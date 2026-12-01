import { NextResponse } from "next/server";
import {
  getBrandCampaignDetail,
  updateBrandCampaign,
  updateBrandCampaignSchema,
} from "@/lib/brand/campaigns";
import {
  brandErrorResponse,
  parseBrandJsonRequest,
  requireBrandApi,
} from "@/lib/brand/http";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const campaign = await getBrandCampaignDetail(auth.session.userId, id);
    return NextResponse.json(
      { campaign },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return brandErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  const parsed = await parseBrandJsonRequest(request, updateBrandCampaignSchema);
  if (!parsed.success) return parsed.response;

  try {
    const { id } = await context.params;
    const campaign = await updateBrandCampaign(auth.session.userId, id, parsed.data);
    return NextResponse.json({ campaign });
  } catch (error) {
    return brandErrorResponse(error);
  }
}

