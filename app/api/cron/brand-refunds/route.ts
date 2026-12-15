import { NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cron/auth";
import { runAutoCreditFallbackSweep } from "@/lib/brand/refunds";
import {
  notifyAdminCampaignLeftover,
  notifyBrandLeftoverAvailable,
} from "@/lib/telegram/notify";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authError = verifyCronAuth(request);
  if (authError) return authError;

  const credited = await runAutoCreditFallbackSweep();
  for (const campaign of credited) {
    await Promise.allSettled([
      notifyBrandLeftoverAvailable({
        brandId: campaign.brandId,
        campaignId: campaign.id,
        campaignTitle: campaign.title,
        amountSantim: campaign.amountSantim,
        fundingMethod: campaign.fundingMethod,
        autoCredited: true,
      }),
      notifyAdminCampaignLeftover({
        campaignTitle: campaign.title,
        amountSantim: campaign.amountSantim,
        fundingMethod: campaign.fundingMethod,
        autoCredited: true,
      }),
    ]);
  }

  return NextResponse.json({ ok: true, autoCredited: credited.length });
}

