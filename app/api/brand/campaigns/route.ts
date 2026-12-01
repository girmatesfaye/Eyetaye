import { NextResponse } from "next/server";
import {
  createBrandCampaign,
  createBrandCampaignSchema,
  listBrandCampaigns,
} from "@/lib/brand/campaigns";
import {
  brandErrorResponse,
  parseBrandJsonRequest,
  requireBrandApi,
} from "@/lib/brand/http";

export async function GET() {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  try {
    const campaigns = await listBrandCampaigns(auth.session.userId);
    return NextResponse.json(
      { campaigns },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return brandErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  const parsed = await parseBrandJsonRequest(request, createBrandCampaignSchema);
  if (!parsed.success) return parsed.response;

  try {
    const campaign = await createBrandCampaign(auth.session.userId, parsed.data);
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    return brandErrorResponse(error);
  }
}

