"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Plus, Calendar, WalletCards } from "lucide-react";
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

  const filtered = useMemo(
    () => campaigns.filter((c) => matchesFilter(c.stage, filter)),
    [campaigns, filter],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-surface-border bg-surface p-1">
          {FILTERS.map((item) => {
            const count = campaigns.filter((c) => matchesFilter(c.stage, item.key)).length;
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors",
                  active
                    ? "bg-brand text-on-brand"
                    : "text-copy-secondary hover:bg-subtle hover:text-copy-primary",
                )}
              >
                <span>{item.label}</span>
                <span
                  className={cn(
                    "font-mono text-xs tabular-nums",
                    active ? "opacity-90" : "text-copy-muted",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <Button asChild className="min-h-10 rounded-xl bg-brand text-on-brand hover:bg-brand-hover">
          <Link href="/brand/campaigns/new">
            <Plus className="size-4" aria-hidden="true" />
            New campaign
          </Link>
        </Button>
      </div>

      {filtered.length === 0 ? (
        <section className="rounded-2xl border border-surface-border bg-surface p-8 text-center">
          <h2 className="text-lg font-bold">
            {campaigns.length === 0 ? "No campaigns yet" : "No campaigns match this filter"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-copy-secondary">
            {campaigns.length === 0
              ? "Create your first campaign draft with your brief, ETB budget, and rights confirmation."
              : "Switch filters or start a new campaign draft for your workspace."}
          </p>
          <Button asChild className="mt-5 min-h-10 rounded-xl bg-brand text-on-brand hover:bg-brand-hover">
            <Link href="/brand/campaigns/new">Create campaign draft</Link>
          </Button>
        </section>
      ) : (
        <div className="space-y-3">
          {filtered.map((campaign) => {
            const endDate = new Date(campaign.endsAt).toLocaleDateString("en-ET", {
              month: "short",
              day: "numeric",
              year: "numeric",
            });
            const canEdit =
              campaign.stage === "DRAFT" || campaign.stage === "CHANGES_REQUESTED";

            return (
              <article
                key={campaign.id}
                className="rounded-2xl border border-surface-border bg-surface p-5 transition-colors hover:border-brand/40"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <BrandStageBadge stage={campaign.stage} />
                      <span className="rounded-xl border border-border-subtle bg-subtle px-2.5 py-0.5 text-xs font-semibold text-copy-secondary">
                        {TYPE_LABELS[campaign.type]}
                      </span>
                      <span className="font-mono text-xs text-copy-muted">
                        {campaign.depositRefCode}
                      </span>
                    </div>

                    <Link
                      href={`/brand/campaigns/${campaign.id}`}
                      className="block truncate text-lg font-bold text-copy-primary hover:text-brand"
                    >
                      {campaign.title}
                    </Link>

                    {campaign.reviewNote &&
                    (campaign.stage === "CHANGES_REQUESTED" || campaign.stage === "REJECTED") ? (
                      <p className="text-xs leading-5 text-state-warning">
                        Review note: {campaign.reviewNote}
                      </p>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-t border-border-subtle pt-4 sm:grid-cols-4 lg:border-t-0 lg:pt-0">
                    <div>
                      <p className="flex items-center gap-1 text-xs text-copy-muted">
                        <WalletCards className="size-3.5" aria-hidden="true" />
                        Funding
                      </p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
                        {formatEtb(campaign.verifiedFundingSantim)}
                      </p>
                      <p className="font-mono text-xs text-copy-muted tabular-nums">
                        of {formatEtb(campaign.budgetSantim)}
                      </p>
                    </div>

                    <div>
                      <p className="flex items-center gap-1 text-xs text-copy-muted">
                        <Eye className="size-3.5" aria-hidden="true" />
                        Verified views
                      </p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
                        {campaign.verifiedViews.toLocaleString("en-ET")}
                      </p>
                      <p className="text-xs text-copy-muted">
                        {campaign.approvedSubmissions} approved
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-copy-muted">Spent</p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
                        {formatEtb(campaign.spentSantim)}
                      </p>
                      <p className="text-xs text-copy-muted">
                        {campaign.submissionCount} clips
                      </p>
                    </div>

                    <div>
                      <p className="flex items-center gap-1 text-xs text-copy-muted">
                        <Calendar className="size-3.5" aria-hidden="true" />
                        Ends
                      </p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
                        {endDate}
                      </p>
                      <div className="mt-1 flex items-center gap-3 text-xs font-semibold">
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
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

