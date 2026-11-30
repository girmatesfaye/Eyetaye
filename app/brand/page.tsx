import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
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

  const campaigns = await prisma.campaign.findMany({
    where: { brandId: membership.brandId },
    select: {
      id: true,
      title: true,
      status: true,
      reviewStatus: true,
      spentSantim: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const liveCount = campaigns.filter((campaign) => campaign.status === "LIVE").length;
  const draftCount = campaigns.filter((campaign) => campaign.status === "DRAFT").length;
  const submittedCount = campaigns.filter((campaign) => campaign.reviewStatus === "SUBMITTED").length;
  const aggregateSpend = campaigns.reduce((sum, campaign) => sum + campaign.spentSantim, 0);
  const submissionCount = campaigns.length
    ? await prisma.submission.count({ where: { campaignId: { in: campaigns.map((campaign) => campaign.id) } } })
    : 0;

  const cards = [
    { label: "Live campaigns", value: String(liveCount) },
    { label: "Draft campaigns", value: String(draftCount) },
    { label: "Awaiting review", value: String(submittedCount) },
    { label: "Submissions", value: String(submissionCount) },
  ];

  return (
    <div className="space-y-8">
      <header className="border-b border-surface-border pb-6">
        <p className="text-sm font-semibold text-brand">Brand workspace</p>
        <h1 className="mt-2 text-3xl font-bold">{membership.brand.name}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-copy-secondary">
          Track campaign reviews, funding, submissions, and campaign spend for this workspace.
        </p>
      </header>

      <section aria-labelledby="overview-heading">
        <h2 id="overview-heading" className="text-lg font-bold">Overview</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => (
            <div key={card.label} className="rounded-2xl border border-surface-border bg-surface p-5">
              <p className="text-sm text-copy-muted">{card.label}</p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">{card.value}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="campaigns-heading" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="rounded-2xl border border-surface-border bg-surface p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 id="campaigns-heading" className="text-lg font-bold">Campaign activity</h2>
            <Link href="/brand/campaigns" className="text-sm font-semibold text-brand hover:underline">View campaigns</Link>
          </div>
          {campaigns.length === 0 ? (
            <p className="mt-5 text-sm text-copy-secondary">No campaigns exist for this workspace yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-border-subtle">
              {campaigns.slice(0, 5).map((campaign) => (
                <li key={campaign.id} className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div>
                    <p className="font-semibold">{campaign.title}</p>
                    <p className="mt-1 text-xs text-copy-muted">{campaign.reviewStatus.replaceAll("_", " ")} · {campaign.status}</p>
                  </div>
                  <p className="font-mono text-sm tabular-nums">{formatEtb(campaign.spentSantim)} spent</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="rounded-2xl border border-surface-border bg-surface p-5">
          <p className="text-sm text-copy-muted">Aggregate spend</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-brand">{formatEtb(aggregateSpend)}</p>
          <p className="mt-3 text-xs leading-5 text-copy-muted">Spent campaign budget. Settlement details appear as campaigns close.</p>
        </aside>
      </section>
    </div>
  );
}
