// Lists submitted Brand Credit top-ups with their associated campaign review data.
import { NextResponse } from "next/server";
import { listAdminBrandWalletTopUps } from "@/lib/admin/brand-wallet-topups";
import { campaignErrorResponse, requireAdminApi } from "@/lib/admin/http";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;
  try {
    const campaignId = new URL(request.url).searchParams.get("campaignId") ?? undefined;
    const topUps = await listAdminBrandWalletTopUps(campaignId);
    return NextResponse.json({ topUps });
  } catch (error) {
    return campaignErrorResponse(error);
  }
}
