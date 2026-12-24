import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import { listBrandCampaigns } from "@/lib/brand/campaigns";
import { BrandCampaignsList } from "@/components/brand/brand-campaigns-list";
import { Button } from "@/components/ui/button";

export const instant = false;

export default async function BrandCampaignsPage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const campaigns = await listBrandCampaigns(session.userId);

  const items = campaigns.map((c) => ({
    id: c.id,
    title: c.title,
    coverImageUrl: c.coverImageUrl,
    type: c.type,
    fundingMode: c.fundingMode,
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
      <header className="flex flex-col gap-4 border-b border-surface-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-copy-primary">
            Manage campaigns
          </h1>
          <p className="mt-1 text-sm text-copy-secondary">
            Track performance, budgets, and creator submissions across your campaigns.
          </p>
        </div>

        <Button
          asChild
          className="h-10 w-full rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover sm:w-auto"
        >
          <Link href="/brand/campaigns/new">
            <Plus className="size-4" aria-hidden="true" />
            New campaign
          </Link>
        </Button>
      </header>

      <BrandCampaignsList campaigns={items} />
    </div>
  );
}
