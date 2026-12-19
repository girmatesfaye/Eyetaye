"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import type { CampaignType, SocialPlatform } from "@prisma/client";
import type { BrandCampaignLifecycleStage } from "@/lib/brand/campaigns-math";
import { BrandStageBadge } from "@/components/brand/campaign-status-badge";
import { Button } from "@/components/ui/button";
import { formatEtb, cn } from "@/lib/utils";

export interface BrandCampaignListItem {
  id: string;
  title: string;
  type: CampaignType;
  stage: BrandCampaignLifecycleStage;
  budgetSantim: number;
  spentSantim: number;
  verifiedFundingSantim: number;
  depositVerified: boolean;
  submissionCount: number;
  approvedSubmissions: number;
  verifiedViews: number;
  platforms: SocialPlatform[];
  endsAt: string;
  depositRefCode: string;
  reviewNote: string | null;
}

type FilterKey = "ALL" | "DRAFT_REVIEW" | "LIVE" | "CLOSED";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "DRAFT_REVIEW", label: "Draft & review" },
  { key: "LIVE", label: "Live & settling" },
  { key: "CLOSED", label: "Closed" },
];

const TYPE_LABELS: Record<CampaignType, string> = {
  CLIPPING: "Clipping",
  MUSIC: "Music",
  LOGO: "Logo",
  UGC: "UGC",
};

function matchesFilter(stage: BrandCampaignLifecycleStage, filter: FilterKey) {
  if (filter === "ALL") return true;
  if (filter === "DRAFT_REVIEW") {
    return (
      stage === "DRAFT" ||
      stage === "SUBMITTED" ||
      stage === "CHANGES_REQUESTED" ||
      stage === "REJECTED" ||
      stage === "AWAITING_DEPOSIT"
    );
  }
  if (filter === "LIVE") return stage === "LIVE" || stage === "SETTLING";
  return stage === "CLOSED";
}

export function BrandCampaignsList({
  campaigns,
}: {
  campaigns: BrandCampaignListItem[];
}) {
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (!matchesFilter(c.stage, filter)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.depositRefCode.toLowerCase().includes(q) ||
        TYPE_LABELS[c.type].toLowerCase().includes(q)
      );
    });
  }, [campaigns, filter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 max-w-full snap-x snap-mandatory items-center gap-1 overflow-x-auto rounded-xl border border-surface-border bg-subtle/50 p-1 sm:flex-wrap sm:overflow-visible">
          {FILTERS.map((item) => {
            const count = campaigns.filter((c) => matchesFilter(c.stage, item.key)).length;
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={cn(
                  "inline-flex min-h-9 shrink-0 snap-start items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors sm:min-h-8",
                  active
                    ? "bg-surface text-copy-primary shadow-xs"
                    : "text-copy-secondary hover:text-copy-primary",
                )}
              >
                <span>{item.label}</span>
                <span
                  className={cn(
                    "font-mono text-[11px] tabular-nums",
                    active ? "text-brand" : "text-copy-muted",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-52">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-copy-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title or ref code..."
              aria-label="Search campaigns"
              className="h-10 w-full rounded-xl border border-surface-border bg-base pl-8 pr-3 text-xs text-copy-primary placeholder:text-copy-muted focus:border-brand focus:outline-none sm:h-9"
            />
          </div>

          <Button asChild className="min-h-10 w-full rounded-xl bg-brand px-3.5 text-xs font-semibold text-on-brand hover:bg-brand-hover sm:h-9 sm:min-h-9 sm:w-auto">
            <Link href="/brand/campaigns/new">
              <Plus className="size-3.5" aria-hidden="true" />
              New campaign
            </Link>
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <section className="rounded-2xl border border-surface-border bg-surface p-10 text-center">
          <h2 className="text-base font-semibold text-copy-primary">
            {campaigns.length === 0 ? "No campaigns yet" : "No campaigns match this view"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-copy-secondary">
            {campaigns.length === 0
              ? "Create your first campaign draft with your brief, ETB budget, and rights confirmation."
              : "Switch filters, clear your search, or start a new campaign draft."}
          </p>
          <Button asChild className="mt-5 h-9 rounded-xl bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover">
            <Link href="/brand/campaigns/new">Create campaign draft</Link>
          </Button>
        </section>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)] gap-4 border-b border-border-subtle bg-subtle/40 px-5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-copy-muted lg:grid">
            <span>Campaign</span>
            <span>Funding &amp; Spend</span>
            <span>Verified Reach</span>
            <span className="text-right">Timeline</span>
          </div>

          <div className="divide-y divide-border-subtle">
            {filtered.map((campaign) => {
              const endDate = new Date(campaign.endsAt).toLocaleDateString("en-ET", {
                month: "short",
                day: "numeric",
                year: "numeric",
              });
              const canEdit =
                campaign.stage === "DRAFT" || campaign.stage === "CHANGES_REQUESTED";
              const budgetBase = Math.max(1, campaign.budgetSantim);
              const fundedPct = Math.min(
                100,
                Math.round((campaign.verifiedFundingSantim / budgetBase) * 100),
              );

              return (
                <article
                  key={campaign.id}
                  className="grid gap-4 px-5 py-4 transition-colors hover:bg-subtle/30 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)] lg:items-center"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <BrandStageBadge stage={campaign.stage} />
                      <span className="rounded-md bg-subtle px-2 py-0.5 text-[11px] font-medium text-copy-secondary">
                        {TYPE_LABELS[campaign.type]}
                      </span>
                      <span className="font-mono text-[11px] text-copy-muted">
                        {campaign.depositRefCode}
                      </span>
                    </div>

                    <Link
                      href={`/brand/campaigns/${campaign.id}`}
                      className="group inline-flex max-w-full items-center gap-1.5 text-sm font-semibold text-copy-primary hover:text-brand"
                    >
                      <span className="truncate">{campaign.title}</span>
                      <ArrowUpRight className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                    </Link>

                    {campaign.reviewNote &&
                    (campaign.stage === "CHANGES_REQUESTED" || campaign.stage === "REJECTED") ? (
                      <p className="text-xs leading-5 text-state-warning">
                        Review note: {campaign.reviewNote}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold tabular-nums text-copy-primary">
                        {formatEtb(campaign.verifiedFundingSantim)}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-copy-muted">
                        of {formatEtb(campaign.budgetSantim)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className="h-full rounded-full bg-brand transition-[width] duration-300"
                        style={{ width: `${fundedPct}%` }}
                      />
                    </div>
                    <p className="font-mono text-[11px] tabular-nums text-copy-muted">
                      {formatEtb(campaign.spentSantim)} spent
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <p className="font-mono text-sm font-semibold tabular-nums text-copy-primary">
                      {campaign.verifiedViews.toLocaleString("en-ET")}
                      <span className="ml-1 font-sans text-xs font-normal text-copy-muted">
                        views
                      </span>
                    </p>
                    <p className="text-xs text-copy-muted tabular-nums">
                      {campaign.approvedSubmissions} approved / {campaign.submissionCount} clips
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-end lg:justify-center lg:gap-1">
                    <p className="font-mono text-xs font-medium tabular-nums text-copy-secondary">
                      Ends {endDate}
                    </p>
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      <Link
                        href={`/brand/campaigns/${campaign.id}`}
                        className="text-brand hover:underline"
                      >
                        Details
                      </Link>
                      {canEdit ? (
                        <Link
                          href={`/brand/campaigns/${campaign.id}/edit`}
                          className="text-copy-secondary hover:text-copy-primary hover:underline"
                        >
                          Edit
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

