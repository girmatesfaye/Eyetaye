"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Eye,
  Heart,
  LayoutGrid,
  List,
  Megaphone,
  Music2,
  Pencil,
  Scissors,
  Search,
  Stamp,
  Video,
  Wallet,
} from "lucide-react";
import type { CampaignFundingMode, CampaignType, SocialPlatform } from "@prisma/client";
import type { BrandCampaignLifecycleStage } from "@/lib/brand/campaigns-math";
import { BrandStageBadge } from "@/components/brand/campaign-status-badge";
import { Button } from "@/components/ui/button";
import { cn, formatEtb } from "@/lib/utils";

export interface BrandCampaignListItem {
  id: string;
  title: string;
  coverImageUrl: string | null;
  type: CampaignType;
  fundingMode: CampaignFundingMode;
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
type ViewMode = "grid" | "list";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "DRAFT_REVIEW", label: "Draft & review" },
  { key: "LIVE", label: "Live & settling" },
  { key: "CLOSED", label: "Closed" },
];

const TYPE_META: Record<CampaignType, { label: string; icon: typeof Scissors }> = {
  CLIPPING: { label: "Clipping", icon: Scissors },
  MUSIC: { label: "Music", icon: Music2 },
  LOGO: { label: "Logo", icon: Stamp },
  UGC: { label: "UGC", icon: Video },
};

const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  TIKTOK: "TikTok",
  INSTAGRAM: "Instagram",
  YOUTUBE: "YouTube",
};

function PlatformIcon({ platform }: { platform: SocialPlatform }) {
  if (platform === "TIKTOK") {
    return (
      <svg viewBox="0 0 24 24" className="size-3.5 fill-current" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52V6.78a4.85 4.85 0 0 1-1-.09z" />
      </svg>
    );
  }
  if (platform === "INSTAGRAM") {
    return (
      <svg
        viewBox="0 0 24 24"
        className="size-3.5 fill-none stroke-current"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-3.5 fill-current" aria-hidden="true">
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81zM9.75 15.02V8.98L15.5 12l-5.75 3.02z" />
    </svg>
  );
}

function PlatformIcons({ platforms }: { platforms: SocialPlatform[] }) {
  const list: SocialPlatform[] =
    platforms.length > 0 ? platforms : ["TIKTOK", "INSTAGRAM", "YOUTUBE"];
  return (
    <div className="flex items-center gap-1">
      {list.map((platform) => (
        <span
          key={platform}
          title={PLATFORM_LABELS[platform]}
          aria-label={PLATFORM_LABELS[platform]}
          className="grid size-6 place-items-center rounded-md border border-border-subtle bg-subtle text-copy-secondary"
        >
          <PlatformIcon platform={platform} />
        </span>
      ))}
    </div>
  );
}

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

function getBudgetProgress(campaign: BrandCampaignListItem) {
  const isPostLaunch =
    campaign.stage === "LIVE" || campaign.stage === "SETTLING" || campaign.stage === "CLOSED";
  const budgetBase = Math.max(1, campaign.budgetSantim);
  const current = isPostLaunch ? campaign.spentSantim : campaign.verifiedFundingSantim;
  const pct = Math.min(100, Math.round((current / budgetBase) * 100));
  return {
    isPostLaunch,
    current,
    pct,
    label: isPostLaunch ? "spent" : "funded",
  };
}

function formatEndDate(endsAt: string) {
  return new Date(endsAt).toLocaleDateString("en-ET", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function CampaignThumb({
  campaign,
  size = "card",
}: {
  campaign: BrandCampaignListItem;
  size?: "card" | "row";
}) {
  const Icon = TYPE_META[campaign.type].icon;
  if (campaign.coverImageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={campaign.coverImageUrl}
        alt={campaign.title}
        className={cn(
          "object-cover transition-transform duration-300 group-hover:scale-[1.03]",
          size === "card" ? "h-full w-full" : "size-12 shrink-0 rounded-xl",
        )}
      />
    );
  }
  return (
    <div
      className={cn(
        "grid place-items-center bg-gradient-to-br from-midnight via-midnight/95 to-brand/40 text-white/90",
        size === "card" ? "h-full w-full" : "size-12 shrink-0 rounded-xl",
      )}
    >
      <Icon className={size === "card" ? "size-9 opacity-80" : "size-5 opacity-90"} aria-hidden="true" />
    </div>
  );
}

export function BrandCampaignsList({
  campaigns,
}: {
  campaigns: BrandCampaignListItem[];
}) {
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  const stats = useMemo(() => {
    let activeCount = 0;
    let totalViews = 0;
    let totalSpendSantim = 0;
    let totalApprovedClips = 0;
    for (const c of campaigns) {
      if (c.stage === "LIVE" || c.stage === "SETTLING") activeCount += 1;
      totalViews += c.verifiedViews;
      totalSpendSantim += c.spentSantim;
      totalApprovedClips += c.approvedSubmissions;
    }
    return { activeCount, totalViews, totalSpendSantim, totalApprovedClips };
  }, [campaigns]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (!matchesFilter(c.stage, filter)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.depositRefCode.toLowerCase().includes(q) ||
        TYPE_META[c.type].label.toLowerCase().includes(q)
      );
    });
  }, [campaigns, filter, query]);

  return (
    <div className="space-y-6">
      {/* Summary KPI strip */}
      <section
        aria-label="Campaign summary"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-surface-border bg-surface p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-copy-muted">
            <Megaphone className="size-3.5 text-brand" aria-hidden="true" />
            Active campaigns
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
            {stats.activeCount}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-copy-muted">
            <Eye className="size-3.5 text-brand" aria-hidden="true" />
            Verified views
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
            {stats.totalViews.toLocaleString("en-ET")}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-copy-muted">
            <Wallet className="size-3.5 text-brand" aria-hidden="true" />
            Total spend
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
            {formatEtb(stats.totalSpendSantim)}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-copy-muted">
            <CheckCircle2 className="size-3.5 text-brand" aria-hidden="true" />
            Approved clips
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
            {stats.totalApprovedClips}
          </p>
        </div>
      </section>

      {/* Toolbar: filters, search, and view switcher */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-copy-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, type, or ref code..."
              aria-label="Search campaigns"
              className="h-10 w-full rounded-xl border border-surface-border bg-surface pl-8 pr-3 text-xs text-copy-primary placeholder:text-copy-muted focus:border-brand focus:outline-none sm:h-9"
            />
          </div>

          <div
            role="group"
            aria-label="View mode"
            className="inline-flex shrink-0 items-center rounded-xl border border-surface-border bg-subtle/50 p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-pressed={viewMode === "grid"}
              aria-label="Card view"
              title="Card view"
              className={cn(
                "grid size-8 place-items-center rounded-lg transition-colors sm:size-7",
                viewMode === "grid"
                  ? "bg-surface text-copy-primary shadow-xs"
                  : "text-copy-muted hover:text-copy-primary",
              )}
            >
              <LayoutGrid className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              aria-label="List view"
              title="List view"
              className={cn(
                "grid size-8 place-items-center rounded-lg transition-colors sm:size-7",
                viewMode === "list"
                  ? "bg-surface text-copy-primary shadow-xs"
                  : "text-copy-muted hover:text-copy-primary",
              )}
            >
              <List className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <section className="rounded-2xl border border-surface-border bg-surface p-10 text-center">
          <h2 className="text-base font-semibold text-copy-primary">
            {campaigns.length === 0 ? "No campaigns yet" : "No campaigns match this view"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-copy-secondary">
            {campaigns.length === 0
              ? "Launch your first campaign with your brief, budget, and creator rules."
              : "Switch filters, clear your search, or start a new campaign draft."}
          </p>
          <Button asChild className="mt-5 h-9 rounded-xl bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover">
            <Link href="/brand/campaigns/new">Create campaign</Link>
          </Button>
        </section>
      ) : viewMode === "grid" ? (
        /* Visual card grid (default) */
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((campaign) => {
            const isUnfunded = campaign.fundingMode === "UNFUNDED";
            const canEdit =
              campaign.stage === "DRAFT" || campaign.stage === "CHANGES_REQUESTED";
            const progress = getBudgetProgress(campaign);
            const endDate = formatEndDate(campaign.endsAt);

            return (
              <article
                key={campaign.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface transition-all duration-200 hover:border-brand/40 hover:shadow-md"
              >
                <Link
                  href={`/brand/campaigns/${campaign.id}`}
                  className="relative aspect-[16/9] w-full overflow-hidden bg-midnight"
                >
                  <CampaignThumb campaign={campaign} size="card" />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                    <BrandStageBadge stage={campaign.stage} />
                    {isUnfunded ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/90 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                        <Heart className="size-3 fill-current" aria-hidden="true" />
                        Community
                      </span>
                    ) : (
                      <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                        {TYPE_META[campaign.type].label}
                      </span>
                    )}
                  </div>
                </Link>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/brand/campaigns/${campaign.id}`}
                      className="min-w-0 flex-1 text-sm font-bold leading-snug text-copy-primary transition-colors group-hover:text-brand"
                    >
                      <span className="line-clamp-2">{campaign.title}</span>
                    </Link>
                    <PlatformIcons platforms={campaign.platforms} />
                  </div>

                  {campaign.reviewNote &&
                  (campaign.stage === "CHANGES_REQUESTED" || campaign.stage === "REJECTED") ? (
                    <p className="mt-2 line-clamp-2 rounded-lg bg-state-warning/10 px-2.5 py-1.5 text-xs text-state-warning">
                      {campaign.reviewNote}
                    </p>
                  ) : null}

                  <div className="mt-4 space-y-1.5">
                    {isUnfunded ? (
                      <div className="flex items-center justify-between rounded-xl bg-subtle/60 px-3 py-2 text-xs">
                        <span className="font-medium text-copy-secondary">Just for Love</span>
                        <span className="font-semibold text-copy-primary">No ETB payout</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold tabular-nums text-copy-primary">
                            {formatEtb(progress.current)}{" "}
                            <span className="font-sans font-normal text-copy-muted">
                              {progress.label}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-copy-muted">
                            {progress.pct}% of {formatEtb(campaign.budgetSantim)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                          <div
                            className="h-full rounded-full bg-brand transition-[width] duration-300"
                            style={{ width: `${progress.pct}%` }}
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border-subtle pt-3 text-xs">
                    <div>
                      <p className="text-[11px] text-copy-muted">Verified views</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-copy-primary">
                        {campaign.verifiedViews.toLocaleString("en-ET")}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-copy-muted">Clips</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-copy-primary">
                        {campaign.approvedSubmissions}{" "}
                        <span className="font-sans font-normal text-copy-muted">
                          / {campaign.submissionCount} approved
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-3.5 text-xs">
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-copy-muted">
                      <Calendar className="size-3.5" aria-hidden="true" />
                      Ends {endDate}
                    </span>
                    <div className="flex items-center gap-2">
                      {canEdit ? (
                        <Link
                          href={`/brand/campaigns/${campaign.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-copy-secondary transition-colors hover:bg-subtle hover:text-copy-primary"
                        >
                          <Pencil className="size-3" aria-hidden="true" />
                          Edit
                        </Link>
                      ) : null}
                      <Link
                        href={`/brand/campaigns/${campaign.id}`}
                        className="inline-flex items-center gap-0.5 rounded-lg bg-brand-dim px-2.5 py-1 font-semibold text-brand transition-colors hover:bg-brand hover:text-on-brand"
                      >
                        Manage
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Compact list view */
        <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)] gap-4 border-b border-border-subtle bg-subtle/40 px-5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-copy-muted lg:grid">
            <span>Campaign</span>
            <span>Budget &amp; Spend</span>
            <span>Verified Reach</span>
            <span className="text-right">Timeline</span>
          </div>

          <div className="divide-y divide-border-subtle">
            {filtered.map((campaign) => {
              const isUnfunded = campaign.fundingMode === "UNFUNDED";
              const canEdit =
                campaign.stage === "DRAFT" || campaign.stage === "CHANGES_REQUESTED";
              const progress = getBudgetProgress(campaign);
              const endDate = formatEndDate(campaign.endsAt);

              return (
                <article
                  key={campaign.id}
                  className="group grid gap-4 px-5 py-4 transition-colors hover:bg-subtle/30 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,0.9fr)] lg:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Link href={`/brand/campaigns/${campaign.id}`} className="shrink-0">
                      <CampaignThumb campaign={campaign} size="row" />
                    </Link>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BrandStageBadge stage={campaign.stage} />
                        {isUnfunded ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                            <Heart className="size-3 fill-current" aria-hidden="true" />
                            Community
                          </span>
                        ) : (
                          <span className="rounded-md bg-subtle px-2 py-0.5 text-[11px] font-medium text-copy-secondary">
                            {TYPE_META[campaign.type].label}
                          </span>
                        )}
                        <PlatformIcons platforms={campaign.platforms} />
                      </div>

                      <Link
                        href={`/brand/campaigns/${campaign.id}`}
                        className="inline-flex max-w-full items-center gap-1 text-sm font-semibold text-copy-primary hover:text-brand"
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
                  </div>

                  <div className="space-y-1.5">
                    {isUnfunded ? (
                      <p className="text-xs font-medium text-copy-secondary">
                        Just for Love · No ETB payout
                      </p>
                    ) : (
                      <>
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold tabular-nums text-copy-primary">
                            {formatEtb(progress.current)}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-copy-muted">
                            of {formatEtb(campaign.budgetSantim)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                          <div
                            className="h-full rounded-full bg-brand transition-[width] duration-300"
                            style={{ width: `${progress.pct}%` }}
                          />
                        </div>
                        <p className="font-mono text-[11px] tabular-nums text-copy-muted">
                          {progress.pct}% {progress.label}
                        </p>
                      </>
                    )}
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
                        Manage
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
