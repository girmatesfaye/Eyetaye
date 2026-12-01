import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/server";
import { listBrandCampaigns } from "@/lib/brand/campaigns";
import { BrandCampaignsList } from "@/components/brand/brand-campaigns-list";

export const instant = false;

export default async function BrandCampaignsPage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const campaigns = await listBrandCampaigns(session.userId);

  const items = campaigns.map((c) => ({
    id: c.id,
    title: c.title,
    type: c.type,
    stage: c.stage,
    budgetSantim: c.budgetSantim,
    spentSantim: c.spentSantim,
    verifiedFundingSantim: c.verifiedFundingSantim,
    depositVerified: c.depositVerified,
    submissionCount: c.submissionCount,
    approvedSubmissions: c.approvedSubmissions,
    verifiedViews: c.verifiedViews,
    platforms: c.platforms,
    endsAt: c.endsAt.toISOString(),
    depositRefCode: c.depositRefCode,
    reviewNote: c.reviewNote,
  }));

  return (
    <div className="space-y-6">
      <header className="border-b border-surface-border pb-6">
        <p className="text-sm font-semibold text-brand">Campaign management</p>
        <h1 className="mt-2 text-3xl font-bold">Campaigns</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-copy-secondary">
          Create drafts, submit for review, track bank-transfer deposit verification, and monitor campaign performance.
        </p>
      </header>

      <BrandCampaignsList campaigns={items} />
    </div>
  );
}
