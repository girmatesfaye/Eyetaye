import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { listBrandCampaigns } from "@/lib/brand/campaigns";
import { BrandStageBadge } from "@/components/brand/campaign-status-badge";
import { Button } from "@/components/ui/button";
import { formatEtb } from "@/lib/utils";

export const instant = false;

export default async function BrandWorkspacePage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const membership = await prisma.brandMembership.findFirst({
    where: { userId: session.userId, role: { in: ["OWNER", "MEMBER"] } },
    include: { brand: true },
  });
  if (!membership) redirect("/sign-in");

  const campaigns = await listBrandCampaigns(session.userId);

  const stageCounts = {
    draft: campaigns.filter((c) => c.stage === "DRAFT" || c.stage === "CHANGES_REQUESTED").length,
    submitted: campaigns.filter((c) => c.stage === "SUBMITTED").length,
    awaitingDeposit: campaigns.filter((c) => c.stage === "AWAITING_DEPOSIT").length,
    live: campaigns.filter((c) => c.stage === "LIVE" || c.stage === "SETTLING").length,
    closed: campaigns.filter((c) => c.stage === "CLOSED").length,
  };

  const aggregateVerifiedViews = campaigns.reduce((sum, c) => sum + c.verifiedViews, 0);
  const aggregateSpend = campaigns.reduce((sum, c) => sum + c.spentSantim, 0);
  const aggregateFunding = campaigns.reduce((sum, c) => sum + c.verifiedFundingSantim, 0);

  const summaryCards = [
    { label: "Live & settling", value: String(stageCounts.live) },
    { label: "Draft & changes", value: String(stageCounts.draft) },
    { label: "In review", value: String(stageCounts.submitted) },
    { label: "Awaiting deposit", value: String(stageCounts.awaitingDeposit) },
    { label: "Closed", value: String(stageCounts.closed) },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-surface-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-brand">Brand workspace</p>
          <h1 className="mt-2 text-3xl font-bold">{membership.brand.name}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-copy-secondary">
            Manage campaign drafts, bank-transfer funding references, verified creator views, and settlement totals.
          </p>
        </div>

        <Button asChild className="min-h-10 shrink-0 rounded-xl bg-brand text-on-brand hover:bg-brand-hover">
          <Link href="/brand/campaigns/new">
            <Plus className="size-4" aria-hidden="true" />
            New campaign
          </Link>
        </Button>
      </header>

      <section aria-labelledby="overview-heading">
        <h2 id="overview-heading" className="text-lg font-bold">Campaign status counts</h2>
        <div className="mt-4 grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          {summaryCards.map((card) => (
            <div key={card.label} className="rounded-2xl border border-surface-border bg-surface p-5">
              <p className="text-xs font-medium text-copy-muted">{card.label}</p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">{card.value}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="campaigns-heading" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="rounded-2xl border border-surface-border bg-surface p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 id="campaigns-heading" className="text-lg font-bold">Recent campaigns</h2>
            <Link href="/brand/campaigns" className="text-sm font-semibold text-brand hover:underline">
              View all
            </Link>
          </div>
          {campaigns.length === 0 ? (
            <div className="mt-5 space-y-3">
              <p className="text-sm text-copy-secondary">
                No campaigns exist for this workspace yet. Create a draft to get your bank transfer reference and submit for review.
              </p>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href="/brand/campaigns/new">Create first campaign</Link>
              </Button>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border-subtle">
              {campaigns.slice(0, 6).map((campaign) => (
                <li key={campaign.id} className="py-4">
                  <Link
                    href={`/brand/campaigns/${campaign.id}`}
                    className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center group"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate font-semibold group-hover:text-brand">{campaign.title}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <BrandStageBadge stage={campaign.stage} />
                        <span className="font-mono text-xs text-copy-muted">
                          {campaign.verifiedViews.toLocaleString("en-ET")} views
                        </span>
                      </div>
                    </div>
                    <p className="font-mono text-sm font-semibold tabular-nums">
                      {formatEtb(campaign.spentSantim)} spent
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-surface-border bg-surface p-5">
            <p className="text-sm text-copy-muted">Aggregate verified views</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
              {aggregateVerifiedViews.toLocaleString("en-ET")}
            </p>
            <p className="mt-2 text-xs leading-5 text-copy-muted">
              Verified API views across approved and settled clips.
            </p>
          </div>

          <div className="rounded-2xl border border-surface-border bg-surface p-5 space-y-4">
            <div>
              <p className="text-sm text-copy-muted">Aggregate spend</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-brand">
                {formatEtb(aggregateSpend)}
              </p>
            </div>
            <div className="border-t border-border-subtle pt-3">
              <p className="text-xs text-copy-muted">Verified bank deposits</p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums">
                {formatEtb(aggregateFunding)}
              </p>
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}
