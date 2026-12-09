// Interactive graphical Admin Overview dashboard with live queue ring, timeframe activity chart, and lifecycle breakdown.
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ClipboardCheck,
  FileStack,
  Radio,
  Scale,
  WalletCards,
} from "lucide-react";
import { formatEtb } from "@/lib/utils";

export interface AdminDailyPoint {
  date: string;
  label: string;
  submissionsApproved: number;
  submissionsPending: number;
  submissionsRejected: number;
  creatorEarningsSantim: number;
  depositsSantim: number;
}

export interface AdminOverviewData {
  pendingCampaignReviews: number;
  pendingModerations: number;
  openAppeals: number;
  pendingWithdrawalCount: number;
  pendingWithdrawalSantim: number;
  pendingBrandRefundCount: number;
  pendingBrandRefundSantim: number;
  unclaimedBrandLeftovers: Array<{
    id: string;
    title: string;
    brandName: string;
    amountSantim: number;
    fundingMethod: string;
    closedAt: string | null;
  }>;
  lifecycle: {
    draft: number;
    live: number;
    settling: number;
    closed: number;
  };
  dailySeries: AdminDailyPoint[];
}

type ChartMetric = "submissions" | "ledger";
type TimeWindow = "7d" | "30d";

export function AdminOverviewDashboard({ data }: { data: AdminOverviewData }) {
  const [metric, setMetric] = useState<ChartMetric>("submissions");
  const [windowRange, setWindowRange] = useState<TimeWindow>("30d");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [hoveredStage, setHoveredStage] = useState<string | null>(null);

  const visibleSeries = useMemo(() => {
    const count = windowRange === "7d" ? 7 : 30;
    return data.dailySeries.slice(-count);
  }, [data.dailySeries, windowRange]);

  const resolvedIndex =
    activeIndex !== null && activeIndex < visibleSeries.length
      ? activeIndex
      : visibleSeries.length - 1;
  const activePoint = visibleSeries[resolvedIndex] ?? null;

  const maxMetricValue = useMemo(() => {
    if (visibleSeries.length === 0) return 1;
    const values = visibleSeries.map((pt) =>
      metric === "submissions"
        ? pt.submissionsApproved + pt.submissionsPending + pt.submissionsRejected
        : Math.max(pt.creatorEarningsSantim, pt.depositsSantim),
    );
    return Math.max(1, ...values);
  }, [visibleSeries, metric]);

  const queueItems = useMemo(
    () => [
      {
        label: "Campaign reviews",
        count: data.pendingCampaignReviews,
        detail: "Brand drafts awaiting approval",
        href: "/admin/campaigns",
        icon: FileStack,
        color: "var(--color-chart-1)",
      },
      {
        label: "Clip moderations",
        count: data.pendingModerations,
        detail: "Creator clips awaiting review",
        href: "/admin/moderation",
        icon: ClipboardCheck,
        color: "var(--color-chart-2)",
      },
      {
        label: "Open appeals",
        count: data.openAppeals,
        detail: "Disputed rejections to resolve",
        href: "/admin/appeals",
        icon: Scale,
        color: "var(--state-warning)",
      },
      {
        label: "Telebirr payouts",
        count: data.pendingWithdrawalCount,
        detail: `${formatEtb(data.pendingWithdrawalSantim)} queued`,
        href: "/admin/withdrawals",
        icon: WalletCards,
        color: "var(--color-chart-5)",
      },
      {
        label: "Brand refunds",
        count: data.pendingBrandRefundCount,
        detail: `${formatEtb(data.pendingBrandRefundSantim)} queued`,
        href: "/admin/brand-refunds",
        icon: WalletCards,
        color: "var(--color-chart-4)",
      },
    ],
    [
      data.pendingCampaignReviews,
      data.pendingModerations,
      data.openAppeals,
      data.pendingWithdrawalCount,
      data.pendingWithdrawalSantim,
      data.pendingBrandRefundCount,
      data.pendingBrandRefundSantim,
    ],
  );

  const totalOpenQueue = queueItems.reduce((sum, item) => sum + item.count, 0);
  const maxQueueCount = Math.max(1, ...queueItems.map((item) => item.count));

  const lifecycleStages = [
    { key: "live", label: "Live", count: data.lifecycle.live, color: "var(--color-chart-1)" },
    { key: "draft", label: "Draft", count: data.lifecycle.draft, color: "var(--color-chart-3)" },
    { key: "settling", label: "Settling", count: data.lifecycle.settling, color: "var(--state-warning)" },
    { key: "closed", label: "Closed", count: data.lifecycle.closed, color: "var(--text-muted)" },
  ];
  const totalCampaigns = Math.max(
    1,
    lifecycleStages.reduce((sum, s) => sum + s.count, 0),
  );

  // Build SVG donut segments for queue pressure
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const queueSegments = useMemo(() => {
    if (totalOpenQueue === 0) return [];
    let offset = 0;
    return queueItems
      .filter((item) => item.count > 0)
      .map((item) => {
        const fraction = item.count / totalOpenQueue;
        const dash = fraction * circumference;
        const segment = {
          label: item.label,
          color: item.color,
          dash,
          offset,
        };
        offset += dash;
        return segment;
      });
  }, [queueItems, totalOpenQueue, circumference]);

  const totalsInWindow = useMemo(() => {
    return visibleSeries.reduce(
      (acc, pt) => ({
        approved: acc.approved + pt.submissionsApproved,
        pending: acc.pending + pt.submissionsPending,
        rejected: acc.rejected + pt.submissionsRejected,
        earnings: acc.earnings + pt.creatorEarningsSantim,
        deposits: acc.deposits + pt.depositsSantim,
      }),
      { approved: 0, pending: 0, rejected: 0, earnings: 0, deposits: 0 },
    );
  }, [visibleSeries]);

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-6 border-b border-surface-border pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-copy-primary">
            Operations Overview
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-copy-secondary">
            Real-time queue pressure, daily clip throughput, and ETB ledger movement across EYETAYE.
          </p>
        </div>

        <div className="flex items-center gap-5 rounded-2xl border border-surface-border bg-surface px-5 py-4">
          <svg
            viewBox="0 0 96 96"
            className="size-20 shrink-0 -rotate-90"
            role="img"
            aria-label={`Open queue items: ${totalOpenQueue}`}
          >
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke="var(--bg-subtle)"
              strokeWidth="10"
            />
            {queueSegments.map((seg) => (
              <circle
                key={seg.label}
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="10"
                strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
                strokeDashoffset={-seg.offset}
                strokeLinecap="butt"
              />
            ))}
          </svg>
          <div className="min-w-0">
            <p className="text-xs font-medium text-copy-muted">Open queue actions</p>
            <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-copy-primary">
              {totalOpenQueue}
            </p>
            <p className="mt-1 font-mono text-xs text-copy-secondary tabular-nums">
              {formatEtb(data.pendingWithdrawalSantim)} awaiting payout
            </p>
          </div>
        </div>
      </header>

      <section
        aria-label="Daily activity and ledger chart"
        className="rounded-2xl border border-surface-border bg-surface p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-copy-primary">
              {metric === "submissions" ? "Daily Clip Submissions" : "Daily ETB Ledger Volume"}
            </h2>
            <p className="mt-0.5 text-xs text-copy-muted">
              {metric === "submissions"
                ? `${totalsInWindow.approved} approved/settled · ${totalsInWindow.pending} pending · ${totalsInWindow.rejected} rejected`
                : `${formatEtb(totalsInWindow.deposits)} deposited · ${formatEtb(totalsInWindow.earnings)} creator earnings`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Chart metric"
              className="inline-flex rounded-xl border border-surface-border bg-base p-1"
            >
              <button
                type="button"
                onClick={() => setMetric("submissions")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  metric === "submissions"
                    ? "bg-brand text-on-brand"
                    : "text-copy-secondary hover:text-copy-primary"
                }`}
              >
                Clips
              </button>
              <button
                type="button"
                onClick={() => setMetric("ledger")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  metric === "ledger"
                    ? "bg-brand text-on-brand"
                    : "text-copy-secondary hover:text-copy-primary"
                }`}
              >
                ETB Volume
              </button>
            </div>

            <div
              role="group"
              aria-label="Time window"
              className="inline-flex rounded-xl border border-surface-border bg-base p-1"
            >
              {(["7d", "30d"] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    setWindowRange(w);
                    setActiveIndex(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    windowRange === w
                      ? "bg-subtle text-copy-primary"
                      : "text-copy-muted hover:text-copy-primary"
                  }`}
                >
                  {w === "7d" ? "7 days" : "30 days"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {activePoint ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-base px-4 py-2.5 text-xs">
            <span className="font-semibold text-copy-primary">{activePoint.label}</span>
            {metric === "submissions" ? (
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                <span className="flex items-center gap-1.5 text-copy-secondary">
                  <span className="size-2 rounded-full bg-[var(--color-chart-1)]" />
                  Approved/Settled: {activePoint.submissionsApproved}
                </span>
                <span className="flex items-center gap-1.5 text-copy-secondary">
                  <span className="size-2 rounded-full bg-[var(--state-warning)]" />
                  Pending: {activePoint.submissionsPending}
                </span>
                <span className="flex items-center gap-1.5 text-copy-secondary">
                  <span className="size-2 rounded-full bg-[var(--color-chart-5)]" />
                  Rejected: {activePoint.submissionsRejected}
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                <span className="flex items-center gap-1.5 text-copy-secondary">
                  <span className="size-2 rounded-full bg-[var(--color-chart-1)]" />
                  Deposits: {formatEtb(activePoint.depositsSantim)}
                </span>
                <span className="flex items-center gap-1.5 text-copy-secondary">
                  <span className="size-2 rounded-full bg-[var(--color-chart-2)]" />
                  Creator earnings: {formatEtb(activePoint.creatorEarningsSantim)}
                </span>
              </div>
            )}
          </div>
        ) : null}

        <div className="mt-5">
          <svg
            viewBox={`0 0 ${Math.max(1, visibleSeries.length) * 28} 160`}
            className="h-44 w-full overflow-visible"
            role="img"
            aria-label="Daily operational chart"
          >
            {[0.25, 0.5, 0.75, 1].map((line) => (
              <line
                key={line}
                x1="0"
                x2={visibleSeries.length * 28}
                y1={140 - line * 124}
                y2={140 - line * 124}
                stroke="var(--border-subtle)"
                strokeDasharray="3 3"
              />
            ))}

            {visibleSeries.map((pt, idx) => {
              const x = idx * 28 + 4;
              const isSelected = idx === resolvedIndex;

              if (metric === "submissions") {
                const total = pt.submissionsApproved + pt.submissionsPending + pt.submissionsRejected;
                const scale = 124 / maxMetricValue;
                const hApproved = pt.submissionsApproved * scale;
                const hPending = pt.submissionsPending * scale;
                const hRejected = pt.submissionsRejected * scale;
                const yApproved = 140 - hApproved;
                const yPending = yApproved - hPending;
                const yRejected = yPending - hRejected;

                return (
                  <g
                    key={pt.date}
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.label}: ${total} submissions`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onFocus={() => setActiveIndex(idx)}
                    onClick={() => setActiveIndex(idx)}
                    className="cursor-pointer outline-none"
                  >
                    <rect
                      x={idx * 28}
                      y="8"
                      width="28"
                      height="136"
                      rx="4"
                      fill={isSelected ? "var(--accent-primary-dim)" : "transparent"}
                    />
                    {hApproved > 0 ? (
                      <rect
                        x={x}
                        y={yApproved}
                        width="20"
                        height={Math.max(2, hApproved)}
                        rx="3"
                        fill="var(--color-chart-1)"
                      />
                    ) : null}
                    {hPending > 0 ? (
                      <rect
                        x={x}
                        y={yPending}
                        width="20"
                        height={Math.max(2, hPending)}
                        rx="3"
                        fill="var(--state-warning)"
                      />
                    ) : null}
                    {hRejected > 0 ? (
                      <rect
                        x={x}
                        y={yRejected}
                        width="20"
                        height={Math.max(2, hRejected)}
                        rx="3"
                        fill="var(--color-chart-5)"
                      />
                    ) : null}
                    {total === 0 ? (
                      <rect x={x} y="138" width="20" height="2" rx="1" fill="var(--border-default)" />
                    ) : null}
                  </g>
                );
              }

              const scale = 124 / maxMetricValue;
              const hDeposit = pt.depositsSantim * scale;
              const hEarning = pt.creatorEarningsSantim * scale;

              return (
                <g
                  key={pt.date}
                  tabIndex={0}
                  role="button"
                  aria-label={`${pt.label}: deposits ${formatEtb(pt.depositsSantim)}, earnings ${formatEtb(pt.creatorEarningsSantim)}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                  className="cursor-pointer outline-none"
                >
                  <rect
                    x={idx * 28}
                    y="8"
                    width="28"
                    height="136"
                    rx="4"
                    fill={isSelected ? "var(--accent-primary-dim)" : "transparent"}
                  />
                  <rect
                    x={x}
                    y={140 - Math.max(2, hDeposit)}
                    width="9"
                    height={Math.max(2, hDeposit)}
                    rx="2"
                    fill={hDeposit > 0 ? "var(--color-chart-1)" : "var(--border-default)"}
                  />
                  <rect
                    x={x + 11}
                    y={140 - Math.max(2, hEarning)}
                    width="9"
                    height={Math.max(2, hEarning)}
                    rx="2"
                    fill={hEarning > 0 ? "var(--color-chart-2)" : "var(--border-default)"}
                  />
                </g>
              );
            })}
          </svg>
          <div className="mt-1 flex justify-between text-[11px] font-mono text-copy-muted">
            <span>{visibleSeries[0]?.label ?? ""}</span>
            <span>{visibleSeries[Math.floor(visibleSeries.length / 2)]?.label ?? ""}</span>
            <span>{visibleSeries[visibleSeries.length - 1]?.label ?? ""}</span>
          </div>
        </div>
        {data.unclaimedBrandLeftovers.length > 0 && (
          <section aria-label="Unclaimed brand campaign balances" className="space-y-3 border-y border-state-warning/40 py-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-copy-primary">Unclaimed campaign balances</h2>
                <p className="mt-1 text-xs text-copy-muted">Closed campaign leftovers awaiting a brand choice or the 14-day credit fallback.</p>
              </div>
              <Link href="/admin/brand-refunds" className="text-xs font-semibold text-brand hover:underline">Open refund queue</Link>
            </div>
            <div className="divide-y divide-surface-border">
              {data.unclaimedBrandLeftovers.map((campaign) => (
                <div key={campaign.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-copy-primary">{campaign.brandName} · {campaign.title}</p>
                    <p className="mt-0.5 text-xs text-copy-muted">Funded via {campaign.fundingMethod}{campaign.closedAt ? ` · Closed ${new Date(campaign.closedAt).toLocaleDateString("en-ET")}` : ""}</p>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums">{formatEtb(campaign.amountSantim)}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-surface-border bg-surface p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-copy-primary">Operational Queues</h2>
            <Link
              href="/admin/reconciliation"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
            >
              <ArrowLeftRight className="size-3.5" aria-hidden="true" />
              Reconciliation
            </Link>
          </div>
          <div className="mt-5 space-y-4">
            {queueItems.map((item) => {
              const Icon = item.icon;
              const widthPct = Math.max(4, Math.round((item.count / maxQueueCount) * 100));
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="block rounded-xl border border-border-subtle bg-base p-4 transition-colors hover:border-brand/50"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-subtle text-copy-primary">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-copy-primary">{item.label}</p>
                        <p className="truncate text-xs text-copy-muted">{item.detail}</p>
                      </div>
                    </div>
                    <span className="font-mono text-xl font-bold tabular-nums text-copy-primary">
                      {item.count}
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${item.count === 0 ? 0 : widthPct}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-surface-border bg-surface p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-copy-primary">Campaign Lifecycle</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-dim px-2.5 py-1 text-xs font-semibold text-brand">
                <Radio className="size-3.5" aria-hidden="true" />
                {data.lifecycle.live} live
              </span>
            </div>
            <p className="mt-1 text-xs text-copy-muted">
              Distribution of all campaigns across lifecycle states
            </p>

            <div className="mt-5 flex h-4 w-full overflow-hidden rounded-full bg-subtle">
              {lifecycleStages.map((stage) => {
                const pct = (stage.count / totalCampaigns) * 100;
                if (pct <= 0) return null;
                const dimmed = hoveredStage !== null && hoveredStage !== stage.key;
                return (
                  <div
                    key={stage.key}
                    onMouseEnter={() => setHoveredStage(stage.key)}
                    onMouseLeave={() => setHoveredStage(null)}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: stage.color,
                      opacity: dimmed ? 0.35 : 1,
                    }}
                    className="h-full transition-opacity"
                    title={`${stage.label}: ${stage.count}`}
                  />
                );
              })}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {lifecycleStages.map((stage) => (
                <div
                  key={stage.key}
                  onMouseEnter={() => setHoveredStage(stage.key)}
                  onMouseLeave={() => setHoveredStage(null)}
                  className={`rounded-xl border px-3.5 py-3 transition-colors ${
                    hoveredStage === stage.key
                      ? "border-brand bg-base"
                      : "border-border-subtle bg-base"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: stage.color }}
                    />
                    <span className="text-xs font-medium text-copy-secondary">{stage.label}</span>
                  </div>
                  <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-copy-primary">
                    {stage.count}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-border-subtle pt-4">
            <Link
              href="/admin/campaigns"
              className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover"
            >
              Open campaign register
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
