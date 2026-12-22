"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Film,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/navigation-controls";
import { Button } from "@/components/ui/button";
import type { PublicCampaignReport } from "@/lib/reports/public-report-math";
import { formatEtb } from "@/lib/utils";

function safeExternalUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-ET", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatCampaignType(type: PublicCampaignReport["campaign"]["type"]): string {
  switch (type) {
    case "CLIPPING":
      return "Clipping";
    case "MUSIC":
      return "Music";
    case "LOGO":
      return "Logo";
    case "UGC":
      return "UGC";
  }
}

function formatStatusLabel(status: PublicCampaignReport["campaign"]["status"]): {
  label: string;
  toneClass: string;
} {
  switch (status) {
    case "LIVE":
      return {
        label: "Live",
        toneClass: "border-brand/40 bg-brand-dim text-brand",
      };
    case "SETTLING":
      return {
        label: "Settling",
        toneClass: "border-warning/40 bg-warning/10 text-warning",
      };
    case "CLOSED":
      return {
        label: "Closed & Settled",
        toneClass: "border-success/40 bg-success/10 text-success",
      };
    case "DRAFT":
      return {
        label: "Draft",
        toneClass: "border-surface-border bg-subtle text-copy-secondary",
      };
  }
}

function formatPlatformLabel(platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE"): string {
  switch (platform) {
    case "TIKTOK":
      return "TikTok";
    case "INSTAGRAM":
      return "Instagram";
    case "YOUTUBE":
      return "YouTube";
  }
}

function formatPricingSummary(campaign: PublicCampaignReport["campaign"]): string {
  const parts: string[] = [];
  if (campaign.cpmSantim && campaign.cpmSantim > 0) {
    parts.push(`${formatEtb(campaign.cpmSantim)} per 1K views`);
  }
  if (campaign.flatFeeSantim > 0) {
    parts.push(`${formatEtb(campaign.flatFeeSantim)} flat per clip`);
  }
  return parts.length > 0 ? parts.join(" + ") : "Custom rate";
}

export function PublicReportView({ report }: { report: PublicCampaignReport }) {
  const [copied, setCopied] = useState(false);
  const { campaign, metrics, financials, topClips } = report;
  const statusBadge = formatStatusLabel(campaign.status);
  const brandSite = safeExternalUrl(campaign.brandWebsite);

  const budget = Math.max(1, metrics.budgetSantim);
  const creatorPct = Math.min(100, Math.round((financials.creatorPayoutsSantim / budget) * 100));
  const feePct = Math.min(
    100 - creatorPct,
    Math.round((financials.platformFeeSantim / budget) * 100),
  );
  const refundPct =
    financials.unspentRefundSantim !== null
      ? Math.max(0, 100 - creatorPct - feePct)
      : 0;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="min-h-screen bg-base text-copy-primary">
      <header className="sticky top-0 z-20 border-b border-surface-border bg-base/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-7 items-center rounded-lg bg-brand px-2.5 text-xs font-extrabold tracking-tight text-on-brand">
              eyeta
            </span>
            <span className="truncate text-sm font-medium text-copy-secondary">
              Campaign Report
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyLink}
              className="h-10 gap-1.5 rounded-xl border-surface-border bg-surface px-3 text-xs font-semibold text-copy-primary hover:bg-subtle"
            >
              {copied ? (
                <>
                  <Check className="size-3.5 text-success" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="size-3.5" aria-hidden="true" />
                  Share link
                </>
              )}
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Executive Header */}
        <section className="space-y-4 border-b border-surface-border pb-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-copy-secondary">
              {campaign.brandLogoUrl ? (
                <img
                  src={campaign.brandLogoUrl}
                  alt={`${campaign.brandName} logo`}
                  className="size-6 shrink-0 rounded-md border border-surface-border bg-white object-contain p-0.5"
                />
              ) : null}
              {brandSite ? (
                <a
                  href={brandSite}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-brand hover:underline"
                >
                  {campaign.brandName}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : (
                <span>{campaign.brandName}</span>
              )}
            </div>
            <span
              className={`inline-flex items-center rounded-xl border px-3 py-1 text-xs font-semibold ${statusBadge.toneClass}`}
            >
              {statusBadge.label}
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-copy-primary sm:text-3xl">
            {campaign.title}
          </h1>

          <dl className="grid gap-3 pt-1 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-copy-muted">Campaign window</dt>
              <dd className="mt-0.5 font-medium text-copy-primary">
                {formatDate(campaign.startsAt)} – {formatDate(campaign.endsAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-copy-muted">Format</dt>
              <dd className="mt-0.5 font-medium text-copy-primary">
                {formatCampaignType(campaign.type)}
                {campaign.platforms.length > 0
                  ? ` (${campaign.platforms.map(formatPlatformLabel).join(", ")})`
                  : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-copy-muted">Payout rate</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-copy-primary sm:text-sm">
                {formatPricingSummary(campaign)}
              </dd>
            </div>
          </dl>
        </section>

        {/* KPI Summary Grid */}
        <section aria-labelledby="kpi-heading">
          <h2 id="kpi-heading" className="sr-only">
            Campaign performance metrics
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-surface-border bg-surface p-4 sm:p-5">
              <div className="flex items-center justify-between text-copy-muted">
                <span className="text-xs font-medium">Verified views</span>
                <Eye className="size-4" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
                {metrics.totalVerifiedViews.toLocaleString("en-ET")}
              </p>
            </div>

            <div className="rounded-2xl border border-surface-border bg-surface p-4 sm:p-5">
              <div className="flex items-center justify-between text-copy-muted">
                <span className="text-xs font-medium">Approved clips</span>
                <Film className="size-4" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
                {metrics.totalApprovedClips.toLocaleString("en-ET")}
              </p>
            </div>

            <div className="rounded-2xl border border-surface-border bg-surface p-4 sm:p-5">
              <div className="flex items-center justify-between text-copy-muted">
                <span className="text-xs font-medium">Active creators</span>
                <Users className="size-4" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
                {metrics.activeCreators.toLocaleString("en-ET")}
              </p>
            </div>

            <div className="rounded-2xl border border-surface-border bg-surface p-4 sm:p-5">
              <div className="flex items-center justify-between text-copy-muted">
                <span className="text-xs font-medium">Budget spent</span>
                <Wallet className="size-4" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-xl font-bold tabular-nums text-brand sm:text-2xl">
                {formatEtb(metrics.budgetSpentSantim)}
              </p>
            </div>
          </div>
        </section>

        {/* Budget Utilization & Transparent Fee Split */}
        <section
          aria-labelledby="financials-heading"
          className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 id="financials-heading" className="text-base font-bold text-copy-primary">
                Budget utilization &amp; fee breakdown
              </h2>
              <p className="mt-0.5 text-xs text-copy-muted">
                {financials.platformFeePercent}% platform fee applies only to settled creator payouts.
              </p>
            </div>
            <p className="font-mono text-sm font-semibold tabular-nums text-copy-primary">
              {metrics.utilizationPct}% utilized
            </p>
          </div>

          {/* Utilization / Split Bar */}
          <div className="mt-4">
            <div
              className="flex h-3 w-full overflow-hidden rounded-full bg-subtle"
              role="img"
              aria-label={`Budget utilization: ${metrics.utilizationPct}% spent of ${formatEtb(metrics.budgetSantim)}`}
            >
              {creatorPct > 0 && (
                <div
                  className="h-full bg-brand transition-all"
                  style={{ width: `${creatorPct}%` }}
                />
              )}
              {feePct > 0 && (
                <div
                  className="h-full bg-brand-soft transition-all"
                  style={{ width: `${feePct}%` }}
                />
              )}
              {!financials.isSettled && metrics.utilizationPct > 0 && creatorPct === 0 && (
                <div
                  className="h-full bg-brand transition-all"
                  style={{ width: `${metrics.utilizationPct}%` }}
                />
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-copy-muted">
              <span>
                Spent:{" "}
                <strong className="font-mono tabular-nums text-copy-primary">
                  {formatEtb(metrics.budgetSpentSantim)}
                </strong>
              </span>
              <span>
                Total budget:{" "}
                <strong className="font-mono tabular-nums text-copy-primary">
                  {formatEtb(metrics.budgetSantim)}
                </strong>
              </span>
            </div>
          </div>

          {/* Ledger-backed accounting rows */}
          <dl className="mt-5 divide-y divide-border-subtle border-t border-border-subtle text-sm">
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-2 text-copy-secondary">
                <span className="size-2.5 rounded-full bg-brand" aria-hidden="true" />
                Creator payouts
              </dt>
              <dd className="font-mono font-semibold tabular-nums text-copy-primary">
                {formatEtb(financials.creatorPayoutsSantim)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-2 text-copy-secondary">
                <span className="size-2.5 rounded-full bg-brand-soft" aria-hidden="true" />
                Platform fee ({financials.platformFeePercent}%)
              </dt>
              <dd className="font-mono font-semibold tabular-nums text-copy-primary">
                {formatEtb(financials.platformFeeSantim)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="flex items-center gap-2 text-copy-secondary">
                <span className="size-2.5 rounded-full bg-subtle border border-surface-border" aria-hidden="true" />
                Unspent budget refund
              </dt>
              <dd className="font-mono font-semibold tabular-nums text-copy-primary">
                {financials.unspentRefundSantim !== null ? (
                  <span className="text-success">
                    {formatEtb(financials.unspentRefundSantim)}
                  </span>
                ) : (
                  <span className="text-xs font-sans font-normal text-copy-muted">
                    Calculated at campaign close
                  </span>
                )}
              </dd>
            </div>
          </dl>

          {refundPct > 0 && financials.unspentRefundSantim !== null && (
            <p className="mt-2 text-xs text-copy-muted">
              {refundPct}% of the deposited budget was returned as unspent refund upon settlement.
            </p>
          )}
        </section>

        {/* Top Performing Clips */}
        <section aria-labelledby="top-clips-heading" className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 id="top-clips-heading" className="text-base font-bold text-copy-primary">
              Top performing clips
            </h2>
            <span className="font-mono text-xs tabular-nums text-copy-muted">
              {topClips.length} shown
            </span>
          </div>

          {topClips.length === 0 ? (
            <div className="rounded-2xl border border-surface-border bg-surface px-5 py-10 text-center">
              <Film className="mx-auto size-7 text-copy-muted" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-copy-primary">
                No approved clips yet
              </p>
              <p className="mt-1 text-xs text-copy-muted">
                Approved creator submissions and verified view counts will appear here.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {topClips.map((clip) => {
                const postUrl = safeExternalUrl(clip.postUrl);
                const content = (
                  <div className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-surface-border bg-surface p-4 transition-colors hover:border-brand/50 hover:bg-elevated">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="inline-flex rounded-lg bg-subtle px-2 py-0.5 text-xs font-semibold text-copy-secondary">
                          {formatPlatformLabel(clip.platform)}
                        </span>
                        <p className="mt-2 truncate text-sm font-semibold text-copy-primary">
                          @{clip.handle.replace(/^@/, "")}
                        </p>
                      </div>
                      <ExternalLink
                        className="size-4 shrink-0 text-copy-muted"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="flex items-baseline justify-between border-t border-border-subtle pt-3">
                      <span className="text-xs text-copy-muted">
                        {clip.status === "SETTLED" ? "Verified views" : "Approved clip"}
                      </span>
                      <span className="font-mono text-sm font-bold tabular-nums text-copy-primary">
                        {clip.status === "SETTLED"
                          ? clip.verifiedViews.toLocaleString("en-ET")
                          : "Pending settlement"}
                      </span>
                    </div>
                  </div>
                );

                return postUrl ? (
                  <a
                    key={clip.id}
                    href={postUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    {content}
                  </a>
                ) : (
                  <div key={clip.id}>{content}</div>
                );
              })}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-6 text-xs text-copy-muted">
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-brand" aria-hidden="true" />
            Verified via official platform APIs and eyeta&apos;s append-only ETB ledger.
          </p>
          <p>Read-only executive report</p>
        </footer>
      </main>
    </div>
  );
}

