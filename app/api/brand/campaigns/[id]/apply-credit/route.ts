import { NextResponse } from "next/server";
import { applyBrandCreditToCampaign } from "@/lib/brand/campaigns";
import { brandErrorResponse, requireBrandApi } from "@/lib/brand/http";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  const { id } = await context.params;

  try {
    const result = await applyBrandCreditToCampaign(auth.session.userId, id);
    return NextResponse.json(result);
  } catch (error) {
    return brandErrorResponse(error);
  }
}
