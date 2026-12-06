// Moves unspent campaign budget into the brand's reusable Klipet Credit wallet.

import { NextResponse } from "next/server";
import { requireBrandApi } from "@/lib/brand/http";
import { getBrandIdForUser, moveCampaignLeftoverToWallet } from "@/lib/brand/refunds";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireBrandApi();
    if (auth.response) return auth.response;
    const brandId = await getBrandIdForUser(auth.session.userId);
    if (!brandId) {
      return NextResponse.json({ error: "No brand workspace found" }, { status: 403 });
    }
    const { id: campaignId } = await context.params;
    const tx = await moveCampaignLeftoverToWallet({
      brandId,
      campaignId,
      actorId: auth.session.userId,
    });
    return NextResponse.json({ transaction: tx }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
