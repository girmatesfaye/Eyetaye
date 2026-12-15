import { NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cron/auth";
import { prisma } from "@/lib/prisma";
import { runSettleCampaign } from "@/worker/jobs/settlement";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authError = verifyCronAuth(request);
  if (authError) return authError;

  const endedCampaigns = await prisma.campaign.findMany({
    where: {
      status: "LIVE",
      endsAt: { lte: new Date() },
    },
    select: { id: true },
    take: 20,
  });

  let settled = 0;
  for (const campaign of endedCampaigns) {
    await runSettleCampaign(campaign.id);
    settled += 1;
  }

  return NextResponse.json({ ok: true, settled });
}

