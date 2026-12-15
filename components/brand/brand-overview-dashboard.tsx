// Interactive graphical Brand Workspace overview powered by real DB time-series, platform mix, and top clips.
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import type { SocialPlatform, SubmissionStatus } from "@prisma/client";
import { BrandStageBadge } from "@/components/brand/campaign-status-badge";
import { Button } from "@/components/ui/button";
import { formatEtb } from "@/lib/utils";
import type { BrandCampaignLifecycleStage } from "@/lib/brand/campaigns-math";

export interface BrandOverviewCampaign {
  id: string;
  title: string;
  type: "CLIPPING" | "MUSIC" | "LOGO" | "UGC";
  stage: BrandCampaignLifecycleStage;
  budgetSantim: number;
  spentSantim: number;
  verifiedFundingSantim: number;
  verifiedViews: number;
}

export interface BrandDailyPoint {
  date: string;
  label: string;
  clipsSubmitted: number;
  verifiedViews: number;
  spendSantim: number;
}

export interface BrandPlatformStat {
  platform: SocialPlatform;
  clips: number;
  views: number;
  payoutSantim: number;
}

export interface BrandTopClip {
  id: string;
  campaignId: string;
  campaignTitle: string;
  platform: SocialPlatform;
  postUrl: string;
  views: number;
  payoutSantim: number;
  status: SubmissionStatus;
}

interface BrandOverviewDashboardProps {
  brandName: string;
  campaigns: BrandOverviewCampaign[];
  dailySeries: BrandDailyPoint[];
  platformStats: BrandPlatformStat[];
  topClips: BrandTopClip[];
}

type TimelineMetric = "views" | "clips" | "spend";
type TimelineWindow = "7d" | "30d";
type PerformanceMetric = "views" | "spend" | "utilization";
type StageFilter = "ALL" | "LIVE" | "REVIEW" | "CLOSED";

const PLATFORM_META: Record<
  SocialPlatform,
  { label: string; color: string }
> = {
  TIKTOK: { label: "TikTok", color: "var(--color-chart-1)" },
  INSTAGRAM: { label: "Instagram Reels", color: "var(--color-chart-2)" },
  YOUTUBE: { label: "YouTube Shorts", color: "var(--color-chart-5)" },
};

export function BrandOverviewDashboard({
  brandName,
  campaigns,
  dailySeries,
  platformStats,
  topClips,
}: BrandOverviewDashboardProps) {
  const [timelineMetric, setTimelineMetric] = useState<TimelineMetric>("views");
  const [timelineWindow, setTimelineWindow] = useState<TimelineWindow>("30d");
  const [activeDayIndex, setActiveDayIndex] = useState<number | null>(null);

  const [metric, setMetric] = useState<PerformanceMetric>("views");
  const [stageFilter, setStageFilter] = useState<StageFilter>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(
    campaigns[0]?.id ?? null,
  );

  const visibleSeries = useMemo(() => {
    const count = timelineWindow === "7d" ? 7 : 30;
    return dailySeries.slice(-count);
  }, [dailySeries, timelineWindow]);

  const resolvedDayIndex =
    activeDayIndex !== null && activeDayIndex < visibleSeries.length
      ? activeDayIndex
      : visibleSeries.length - 1;
  const activeDay = visibleSeries[resolvedDayIndex] ?? null;

  const maxTimelineValue = useMemo(() => {
    if (visibleSeries.length === 0) return 1;
    const vals = visibleSeries.map((pt) =>
      timelineMetric === "views"
        ? pt.verifiedViews
        : timelineMetric === "clips"
          ? pt.clipsSubmitted
          : pt.spendSantim,
    );
    return Math.max(1, ...vals);
  }, [visibleSeries, timelineMetric]);

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (stageFilter === "ALL") return true;
      if (stageFilter === "LIVE") {
        return c.stage === "LIVE" || c.stage === "SETTLING";
      }
      if (stageFilter === "REVIEW") {
        return (
          c.stage === "DRAFT" ||
          c.stage === "CHANGES_REQUESTED" ||
          c.stage === "SUBMITTED" ||
          c.stage === "AWAITING_DEPOSIT"
        );
      }
      return c.stage === "CLOSED" || c.stage === "REJECTED";
    });
  }, [campaigns, stageFilter]);

  const totals = useMemo(() => {
    return campaigns.reduce(
      (acc, c) => ({
        views: acc.views + c.verifiedViews,
        spent: acc.spent + c.spentSantim,
        funding: acc.funding + c.verifiedFundingSantim,
        budget: acc.budget + c.budgetSantim,
      }),
      { views: 0, spent: 0, funding: 0, budget: 0 },
    );
  }, [campaigns]);

  const fundingBase = totals.funding > 0 ? totals.funding : totals.budget;
  const utilizationPct =
    fundingBase > 0
      ? Math.min(100, Math.round((totals.spent / fundingBase) * 100))
      : 0;

  const chartCampaigns = useMemo(
    () => filteredCampaigns.slice(0, 8),
    [filteredCampaigns],
  );
  const selectedCampaign =
    chartCampaigns.find((c) => c.id === selectedId) ?? chartCampaigns[0] ?? null;

  const maxChartValue = useMemo(() => {
    if (chartCampaigns.length === 0) return 1;
    const values = chartCampaigns.map((c) => {
      if (metric === "views") return c.verifiedViews;
      if (metric === "spend") return c.spentSantim;
      const denom = c.verifiedFundingSantim > 0 ? c.verifiedFundingSantim : c.budgetSantim;
      return denom > 0 ? Math.min(100, Math.round((c.spentSantim / denom) * 100)) : 0;
    });
    return Math.max(1, ...values);
  }, [chartCampaigns, metric]);

  const normalizedPlatforms = useMemo(() => {
    const byPlatform = new Map(platformStats.map((p) => [p.platform, p]));
    const platforms: SocialPlatform[] = ["TIKTOK", "INSTAGRAM", "YOUTUBE"];
    const rows = platforms.map((p) => {
      const existing = byPlatform.get(p);
      return {
        platform: p,
        label: PLATFORM_META[p].label,
        color: PLATFORM_META[p].color,
        clips: existing?.clips ?? 0,
        views: existing?.views ?? 0,
        payoutSantim: existing?.payoutSantim ?? 0,
      };
    });
    const maxViews = Math.max(1, ...rows.map((r) => r.views));
    return { rows, maxViews };
  }, [platformStats]);

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const spentDash = (utilizationPct / 100) * circumference;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-6 border-b border-surface-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-copy-muted">
            Brand Workspace
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-copy-primary">
            {brandName}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-copy-secondary">
            Live analytics across your campaigns: verified creator views, platform reach, and ETB budget utilization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3.5 rounded-2xl border border-surface-border bg-surface px-4 py-3">
            <svg
              viewBox="0 0 96 96"
              className="size-12 shrink-0 -rotate-90"
              role="img"
              aria-label={`Budget utilization ${utilizationPct}%`}
            >
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="var(--bg-subtle)"
                strokeWidth="10"
              />
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="10"
                strokeDasharray={`${spentDash} ${circumference - spentDash}`}
                strokeLinecap="round"
              />
            </svg>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
                Budget utilized
              </p>
              <p className="font-mono text-lg font-bold tabular-nums text-copy-primary">
                {utilizationPct}%
              </p>
              <p className="font-mono text-[11px] text-copy-secondary tabular-nums">
                {formatEtb(totals.spent)} / {formatEtb(fundingBase)}
              </p>
            </div>
          </div>

          <Button
            asChild
            className="h-10 shrink-0 rounded-xl bg-brand px-4 text-xs font-semibold text-on-brand hover:bg-brand-hover"
          >
            <Link href="/brand/campaigns/new">
              <Plus className="size-4" aria-hidden="true" />
              New campaign
            </Link>
          </Button>
        </div>
      </header>

      <section
        aria-label="Key metrics"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-surface-border bg-border-subtle lg:grid-cols-4"
      >
        <div className="bg-surface p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            Verified views
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {totals.views.toLocaleString("en-ET")}
          </p>
          <p className="mt-1 text-xs text-copy-secondary">
            Across {campaigns.length} {campaigns.length === 1 ? "campaign" : "campaigns"}
          </p>
        </div>

        <div className="bg-surface p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            Total spent
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {formatEtb(totals.spent)}
          </p>
          <p className="mt-1 font-mono text-xs text-copy-secondary tabular-nums">
            of {formatEtb(fundingBase)} funded
          </p>
        </div>

        <div className="bg-surface p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            Live &amp; settling
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {campaigns.filter((c) => c.stage === "LIVE" || c.stage === "SETTLING").length}
          </p>
          <p className="mt-1 text-xs text-copy-secondary">
            {campaigns.filter((c) => c.stage === "AWAITING_DEPOSIT" || c.stage === "SUBMITTED").length} awaiting review/deposit
          </p>
        </div>

        <div className="bg-surface p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            Active platforms
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {platformStats.length}
          </p>
          <p className="mt-1 text-xs text-copy-secondary">
            {topClips.length} top performing clips
          </p>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-surface-border bg-surface p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-copy-primary">
                {timelineMetric === "views"
                  ? "Daily Verified Views"
                  : timelineMetric === "clips"
                    ? "Daily Clip Submissions"
                    : "Daily ETB Spend"}
              </h2>
              <p className="mt-0.5 text-xs text-copy-muted">
                Real submission &amp; ledger activity over the last{" "}
                {timelineWindow === "7d" ? "7" : "30"} days
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Timeline metric"
                className="inline-flex rounded-xl border border-surface-border bg-base p-1"
              >
                {(
                  [
                    { id: "views", label: "Views" },
                    { id: "clips", label: "Clips" },
                    { id: "spend", label: "Spend" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTimelineMetric(t.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      timelineMetric === t.id
                        ? "bg-brand text-on-brand"
                        : "text-copy-secondary hover:text-copy-primary"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div
                role="group"
                aria-label="Timeline window"
                className="inline-flex rounded-xl border border-surface-border bg-base p-1"
              >
                {(["7d", "30d"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      setTimelineWindow(w);
                      setActiveDayIndex(null);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      timelineWindow === w
                        ? "bg-subtle text-copy-primary"
                        : "text-copy-muted hover:text-copy-primary"
                    }`}
                  >
                    {w === "7d" ? "7d" : "30d"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {activeDay ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-base px-4 py-2.5 text-xs">
              <span className="font-semibold text-copy-primary">{activeDay.label}</span>
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-copy-secondary">
                <span>{activeDay.verifiedViews.toLocaleString("en-ET")} views</span>
                <span>{activeDay.clipsSubmitted} clips</span>
                <span>{formatEtb(activeDay.spendSantim)}</span>
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <svg
              viewBox={`0 0 ${Math.max(1, visibleSeries.length) * 28} 150`}
              className="h-40 w-full overflow-visible"
              role="img"
              aria-label="Brand 30-day performance chart"
            >
              {[0.25, 0.5, 0.75, 1].map((line) => (
                <line
                  key={line}
                  x1="0"
                  x2={visibleSeries.length * 28}
                  y1={134 - line * 116}
                  y2={134 - line * 116}
                  stroke="var(--border-subtle)"
                  strokeDasharray="3 3"
                />
              ))}

              {visibleSeries.map((pt, idx) => {
                const rawVal =
                  timelineMetric === "views"
                    ? pt.verifiedViews
                    : timelineMetric === "clips"
                      ? pt.clipsSubmitted
                      : pt.spendSantim;
                const height = (rawVal / maxTimelineValue) * 116;
                const isSelected = idx === resolvedDayIndex;
                return (
                  <g
                    key={pt.date}
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.label}: ${rawVal}`}
                    onMouseEnter={() => setActiveDayIndex(idx)}
                    onFocus={() => setActiveDayIndex(idx)}
                    onClick={() => setActiveDayIndex(idx)}
                    className="cursor-pointer outline-none"
                  >
                    <rect
                      x={idx * 28}
                      y="8"
                      width="28"
                      height="130"
                      rx="4"
                      fill={isSelected ? "var(--accent-primary-dim)" : "transparent"}
                    />
                    <rect
                      x={idx * 28 + 5}
                      y={rawVal > 0 ? 134 - Math.max(4, height) : 132}
                      width="18"
                      height={rawVal > 0 ? Math.max(4, height) : 2}
                      rx="3"
                      fill={
                        rawVal > 0
                          ? isSelected
                            ? "var(--accent-primary)"
                            : "var(--accent-soft)"
                          : "var(--border-default)"
                      }
                    />
                  </g>
                );
              })}
            </svg>
            <div className="mt-1 flex justify-between font-mono text-[11px] text-copy-muted">
              <span>{visibleSeries[0]?.label ?? ""}</span>
              <span>{visibleSeries[Math.floor(visibleSeries.length / 2)]?.label ?? ""}</span>
              <span>{visibleSeries[visibleSeries.length - 1]?.label ?? ""}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-surface-border bg-surface p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-copy-primary">Platform Reach</h2>
            <p className="mt-0.5 text-xs text-copy-muted">
              Approved &amp; settled views by social platform
            </p>
            <div className="mt-5 space-y-4">
              {normalizedPlatforms.rows.map((row) => {
                const widthPct =
                  row.views > 0
                    ? Math.max(6, Math.round((row.views / normalizedPlatforms.maxViews) * 100))
                    : 0;
                return (
                  <div key={row.platform} className="rounded-xl border border-border-subtle bg-base p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-copy-primary">{row.label}</span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-copy-secondary">
                        {row.views.toLocaleString("en-ET")} views
                      </span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${widthPct}%`, backgroundColor: row.color }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-copy-muted tabular-nums">
                      <span>{row.clips} {row.clips === 1 ? "clip" : "clips"}</span>
                      <span>{formatEtb(row.payoutSantim)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 border-t border-border-subtle pt-4 flex items-center justify-between text-xs">
            <span className="text-copy-muted">Total verified views</span>
            <span className="font-mono text-base font-bold tabular-nums text-copy-primary">
              {totals.views.toLocaleString("en-ET")}
            </span>
          </div>
        </div>
      </section>

      <section
        aria-label="Campaign performance chart"
        className="rounded-2xl border border-surface-border bg-surface p-6"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-copy-primary">
              Campaign Performance Comparison
            </h2>
            <p className="mt-0.5 text-xs text-copy-muted">
              Select any campaign bar to inspect verified views, spend, and deposit coverage
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Performance metric"
              className="inline-flex rounded-xl border border-surface-border bg-base p-1"
            >
              {(
                [
                  { id: "views", label: "Views" },
                  { id: "spend", label: "Spend (ETB)" },
                  { id: "utilization", label: "Budget %" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMetric(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    metric === tab.id
                      ? "bg-brand text-on-brand"
                      : "text-copy-secondary hover:text-copy-primary"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Stage filter"
              className="inline-flex rounded-xl border border-surface-border bg-base p-1"
            >
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "LIVE", label: "Live" },
                  { id: "REVIEW", label: "Draft & Review" },
                  { id: "CLOSED", label: "Closed" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStageFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    stageFilter === f.id
                      ? "bg-subtle text-copy-primary"
                      : "text-copy-muted hover:text-copy-primary"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {chartCampaigns.length === 0 ? (
          <div className="mt-6 rounded-xl border border-border-subtle bg-base p-6 text-center">
            <p className="text-sm text-copy-secondary">
              No campaigns match this filter yet.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="space-y-3">
              {chartCampaigns.map((c) => {
                const denom =
                  c.verifiedFundingSantim > 0 ? c.verifiedFundingSantim : c.budgetSantim;
                const util =
                  denom > 0
                    ? Math.min(100, Math.round((c.spentSantim / denom) * 100))
                    : 0;
                const rawVal =
                  metric === "views"
                    ? c.verifiedViews
                    : metric === "spend"
                      ? c.spentSantim
                      : util;
                const barWidth = Math.max(
                  rawVal > 0 ? 4 : 0,
                  Math.round((rawVal / maxChartValue) * 100),
                );
                const isSelected = selectedCampaign?.id === c.id;
                const formattedVal =
                  metric === "views"
                    ? `${c.verifiedViews.toLocaleString("en-ET")} views`
                    : metric === "spend"
                      ? formatEtb(c.spentSantim)
                      : `${util}%`;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onMouseEnter={() => setSelectedId(c.id)}
                    onFocus={() => setSelectedId(c.id)}
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      isSelected
                        ? "border-brand bg-base"
                        : "border-border-subtle bg-base/60 hover:border-surface-border"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-sm font-semibold text-copy-primary">
                        {c.title}
                      </span>
                      <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-copy-secondary">
                        {formattedVal}
                      </span>
                    </div>
                    <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor: isSelected
                            ? "var(--accent-primary)"
                            : "var(--accent-soft)",
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedCampaign ? (
              <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-base p-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-copy-muted">
                        Selected campaign · {selectedCampaign.type}
                      </p>
                      <h3 className="mt-1 truncate text-lg font-bold text-copy-primary">
                        {selectedCampaign.title}
                      </h3>
                    </div>
                    <BrandStageBadge stage={selectedCampaign.stage} />
                  </div>

                  <dl className="grid grid-cols-2 gap-3 pt-2">
                    <div className="rounded-xl bg-surface p-3">
                      <dt className="text-xs text-copy-muted">Verified views</dt>
                      <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-copy-primary">
                        {selectedCampaign.verifiedViews.toLocaleString("en-ET")}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-surface p-3">
                      <dt className="text-xs text-copy-muted">Spent</dt>
                      <dd className="mt-1 font-mono text-lg font-bold tabular-nums text-brand">
                        {formatEtb(selectedCampaign.spentSantim)}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-surface p-3">
                      <dt className="text-xs text-copy-muted">Target budget</dt>
                      <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-copy-primary">
                        {formatEtb(selectedCampaign.budgetSantim)}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-surface p-3">
                      <dt className="text-xs text-copy-muted">Verified deposit</dt>
                      <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-copy-primary">
                        {formatEtb(selectedCampaign.verifiedFundingSantim)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-5 border-t border-border-subtle pt-4">
                  <Button asChild variant="outline" className="w-full rounded-xl">
                    <Link href={`/brand/campaigns/${selectedCampaign.id}`}>
                      Inspect campaign details
                    </Link>
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-surface-border bg-surface p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-copy-primary">
              Top Performing Clips
            </h2>
            <span className="text-xs text-copy-muted">Approved &amp; settled</span>
          </div>

          {topClips.length === 0 ? (
            <p className="mt-5 text-sm text-copy-secondary">
              Approved creator clips will appear here with real verified views once submissions arrive.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border-subtle">
              {topClips.map((clip) => (
                <li key={clip.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <Link
                      href={`/brand/campaigns/${clip.campaignId}`}
                      className="truncate block text-sm font-semibold text-copy-primary hover:text-brand"
                    >
                      {clip.campaignTitle}
                    </Link>
                    <p className="mt-0.5 text-xs text-copy-muted">
                      {PLATFORM_META[clip.platform].label} · {clip.status === "SETTLED" ? "Settled" : "Approved"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-sm font-bold text-copy-primary">
                        {clip.views.toLocaleString("en-ET")} views
                      </p>
                      <p className="text-xs text-copy-muted">
                        {formatEtb(clip.payoutSantim)}
                      </p>
                    </div>
                    <a
                      href={clip.postUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${PLATFORM_META[clip.platform].label} clip`}
                      className="grid size-8 place-items-center rounded-lg border border-surface-border bg-base text-copy-secondary hover:border-brand hover:text-brand"
                    >
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-surface-border bg-surface p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-copy-primary">
              Campaigns ({filteredCampaigns.length})
            </h2>
            <Link
              href="/brand/campaigns"
              className="text-sm font-semibold text-brand hover:underline"
            >
              View all
            </Link>
          </div>
          {filteredCampaigns.length === 0 ? (
            <div className="mt-5 space-y-3">
              <p className="text-sm text-copy-secondary">
                No campaigns in this stage yet. Create a draft to get your bank transfer reference.
              </p>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href="/brand/campaigns/new">Create first campaign</Link>
              </Button>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border-subtle">
              {filteredCampaigns.slice(0, 5).map((campaign) => (
                <li key={campaign.id} className="py-3.5">
                  <Link
                    href={`/brand/campaigns/${campaign.id}`}
                    className="group grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate font-semibold group-hover:text-brand">
                        {campaign.title}
                      </p>
                      <BrandStageBadge stage={campaign.stage} />
                    </div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-copy-primary">
                      {formatEtb(campaign.spentSantim)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
