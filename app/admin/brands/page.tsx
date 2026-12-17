import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import {
  BrandsPartnerPass,
  type AdminBrandPartnerPassRow,
  type AdminUnfundedCodeRow,
} from "@/components/admin/brands-partner-pass";

export const instant = false;

export default async function AdminBrandsPage() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN" || !session.twoFactorVerified) {
    redirect("/sign-in");
  }

  const now = new Date();
  const [brandRows, codeRows] = await Promise.all([
    prisma.brand.findMany({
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
    }),
    prisma.unfundedAccessCode.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        code: true,
        creditsGranted: true,
        maxRedemptions: true,
        usedCount: true,
        expiresAt: true,
        brandId: true,
        brand: { select: { id: true, name: true } },
        isRevoked: true,
        createdByAdminId: true,
        createdAt: true,
      },
    }),
  ]);

  const initialBrands: AdminBrandPartnerPassRow[] = brandRows.map((brand) => ({
    id: brand.id,
    name: brand.name,
    website: brand.website,
    industry: brand.industry,
    isAgency: brand.isAgency,
    unfundedCampaignCredits: brand.unfundedCampaignCredits,
    unfundedAccessExpiresAt: brand.unfundedAccessExpiresAt?.toISOString() ?? null,
    hasActiveAccess:
      brand.unfundedCampaignCredits > 0 &&
      (!brand.unfundedAccessExpiresAt || brand.unfundedAccessExpiresAt > now),
    activeUnfundedCampaignsCount: brand.campaigns.filter(
      (c) => c.status === "LIVE" || c.status === "SETTLING",
    ).length,
    totalUnfundedCampaignsCount: brand.campaigns.length,
    createdAt: brand.createdAt.toISOString(),
  }));

  const initialCodes: AdminUnfundedCodeRow[] = codeRows.map((row) => ({
    ...row,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-copy-primary">Brands & Partner Pass</h1>
        <p className="mt-1 text-sm text-copy-secondary">
          Grant Community (Unfunded) campaign credits to trusted brands and manage invite-only
          Partner Pass codes and magic links.
        </p>
      </div>
      <BrandsPartnerPass initialBrands={initialBrands} initialCodes={initialCodes} />
    </div>
  );
}
