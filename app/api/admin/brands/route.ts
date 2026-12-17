import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin/http";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";

  const now = new Date();
  const rows = await prisma.brand.findMany({
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { industry: { contains: query, mode: "insensitive" } },
            { website: { contains: query, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: [{ unfundedCampaignCredits: "desc" }, { createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      name: true,
      website: true,
      industry: true,
      isAgency: true,
      unfundedCampaignCredits: true,
      unfundedAccessExpiresAt: true,
      createdAt: true,
      campaigns: {
        where: { fundingMode: "UNFUNDED" },
        select: { id: true, status: true },
      },
    },
  });

  const brands = rows.map((brand) => {
    const activeUnfundedCampaignsCount = brand.campaigns.filter(
      (c) => c.status === "LIVE" || c.status === "SETTLING",
    ).length;
    const totalUnfundedCampaignsCount = brand.campaigns.length;
    const hasActiveAccess =
      brand.unfundedCampaignCredits > 0 &&
      (!brand.unfundedAccessExpiresAt || brand.unfundedAccessExpiresAt > now);

    return {
      id: brand.id,
      name: brand.name,
      website: brand.website,
      industry: brand.industry,
      isAgency: brand.isAgency,
      unfundedCampaignCredits: brand.unfundedCampaignCredits,
      unfundedAccessExpiresAt: brand.unfundedAccessExpiresAt?.toISOString() ?? null,
      hasActiveAccess,
      activeUnfundedCampaignsCount,
      totalUnfundedCampaignsCount,
      createdAt: brand.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ brands }, { headers: { "Cache-Control": "private, no-store" } });
}
