// Creator clips workspace showing performance summary, filters, live view progress, and settlement history.
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, CheckCircle2, Coins, ExternalLink, TrendingUp, Video } from "lucide-react";
import type { SocialPlatform, SubmissionStatus } from "@prisma/client";
import { ShareMilestoneButton } from "@/components/clips/share-milestone-button";
import { WorkspaceLoading } from "@/components/layout/workspace-loading";
import { CreatorWorkspacePageHeader } from "@/components/layout/creator-workspace-page-header";
import { getSession } from "@/lib/auth/server";
import { estimateSubmissionEarningsSantim } from "@/lib/campaigns/live-stats-math";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";

const groups: Array<{ status: SubmissionStatus; title: string; tone: string }> = [
  { status: "PENDING_REVIEW", title: "Pending review", tone: "text-warning" },
  { status: "APPROVED", title: "Approved", tone: "text-brand" },
  { status: "REJECTED", title: "Rejected", tone: "text-error" },
  { status: "SETTLED", title: "Settled", tone: "text-success" },
];

type PlatformFilter = "ALL" | SocialPlatform;
type DaysFilter = "all" | "7" | "30" | "90";

const PLATFORM_OPTIONS: Array<{ value: PlatformFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "TIKTOK", label: "TikTok" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "YOUTUBE", label: "YouTube" },
];

const DAYS_OPTIONS: Array<{ value: DaysFilter; label: string }> = [
  { value: "all", label: "All time" },
  { value: "7", label: "7d" },
  { value: "30", label: "30d" },
  { value: "90", label: "90d" },
];

function parsePlatformFilter(raw?: string): PlatformFilter {
  const upper = raw?.toUpperCase();
  if (upper === "TIKTOK" || upper === "INSTAGRAM" || upper === "YOUTUBE") return upper;
  return "ALL";
}

function parseDaysFilter(raw?: string): DaysFilter {
  if (raw === "7" || raw === "30" || raw === "90") return raw;
  return "all";
}

function getCutoffTimestamp(days: DaysFilter): number | null {
  if (days === "all") return null;
  return Date.now() - Number(days) * 86_400_000;
}

function buildFilterHref(platform: PlatformFilter, days: DaysFilter): string {
  const params = new URLSearchParams();
  if (platform !== "ALL") params.set("platform", platform);
  if (days !== "all") params.set("days", days);
  const query = params.toString();
  return query ? `/clips?${query}` : "/clips";
}

export default function ClipsPage({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string; days?: string }>;
}) {
  return (
    <Suspense fallback={<WorkspaceLoading label="Loading your clips…" />}>
      <ClipsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ClipsContent({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string; days?: string }>;
}) {
  const [session, resolvedParams] = await Promise.all([getSession(), searchParams]);
  if (!session) redirect("/sign-in?next=%2Fclips");
  if (session.role !== "CREATOR") redirect("/discover");

  const platformFilter = parsePlatformFilter(resolvedParams.platform);
  const daysFilter = parseDaysFilter(resolvedParams.days);

  const submissions = await prisma.submission.findMany({
    where: { userId: session.userId },
    orderBy: { submittedAt: "desc" },
    select: {
      id: true,
      status: true,
      postUrl: true,
      rejectionReason: true,
      baselineViews: true,
      latestViews: true,
      latestViewsAt: true,
      finalViews: true,
      payoutSantim: true,
      submittedAt: true,
      platform: true,
      campaign: {
        select: {
          id: true,
          title: true,
          fundingMode: true,
          minViews: true,
          flatFeeSantim: true,
          cpmSantim: true,
          capPerPostSantim: true,
        },
      },
    },
  });

  const cutoffMs = getCutoffTimestamp(daysFilter);
  const filteredSubmissions = submissions.filter((submission) => {
    if (platformFilter !== "ALL" && submission.platform !== platformFilter) return false;
    if (cutoffMs !== null && submission.submittedAt.getTime() < cutoffMs) return false;
    return true;
  });

  const enrichedSubmissions = filteredSubmissions.map((submission) => {
    const liveEstimate = submission.status === "APPROVED"
      ? estimateSubmissionEarningsSantim({
          baselineViews: submission.baselineViews,
          latestViews: submission.latestViews,
          minViews: submission.campaign.minViews,
          flatFeeSantim: submission.campaign.flatFeeSantim,
          cpmSantim: submission.campaign.cpmSantim,
          capPerPostSantim: submission.campaign.capPerPostSantim,
        })
      : null;

    const displayedSantim = submission.status === "SETTLED"
      ? submission.payoutSantim ?? 0
      : liveEstimate?.estimatedSantim ?? 0;

    let gainedViews = 0;
    if (submission.status === "APPROVED" && liveEstimate) {
      gainedViews = liveEstimate.gainedViews;
    } else if (submission.status === "SETTLED") {
      const baseline = Math.max(0, submission.baselineViews ?? 0);
      const finalOrLatest = Math.max(baseline, submission.finalViews ?? submission.latestViews ?? baseline);
      gainedViews = Math.max(0, finalOrLatest - baseline);
    }

    return { submission, liveEstimate, displayedSantim, gainedViews };
  });

  const totalViewsGained = enrichedSubmissions.reduce((sum, item) => sum + item.gainedViews, 0);
  const totalEarnedSantim = enrichedSubmissions.reduce((sum, item) => sum + item.displayedSantim, 0);
  const totalSubmissions = enrichedSubmissions.length;
  const approvedCount = enrichedSubmissions.filter(
    ({ submission }) => submission.status === "APPROVED" || submission.status === "SETTLED",
  ).length;
  const approvalRatePct = totalSubmissions > 0 ? Math.round((approvedCount / totalSubmissions) * 100) : 0;

  return (
    <div className="space-y-6 pb-10">
      <CreatorWorkspacePageHeader
        title="My clips"
        description="Track your submissions, verified views, and earnings."
        action={(
          <Link href="/discover" className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-surface-border px-3 text-sm font-semibold text-copy-primary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:self-auto">
            Find a campaign <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      />

      {submissions.length > 0 && (
        <>
          {/* Platform & Timeframe Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <nav aria-label="Filter clips by platform" className="flex flex-wrap items-center gap-1.5">
              {PLATFORM_OPTIONS.map((option) => {
                const active = platformFilter === option.value;
                return (
                  <Link
                    key={option.value}
                    href={buildFilterHref(option.value, daysFilter)}
                    aria-current={active ? "true" : undefined}
                    className={`inline-flex min-h-9 items-center rounded-xl px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                      active
                        ? "bg-brand text-on-brand"
                        : "border border-surface-border bg-surface text-copy-secondary hover:bg-subtle hover:text-copy-primary"
                    }`}
                  >
                    {option.label}
                  </Link>
                );
              })}
            </nav>

            <nav aria-label="Filter clips by timeframe" className="inline-flex self-start rounded-xl border border-surface-border bg-surface p-1 sm:self-auto">
              {DAYS_OPTIONS.map((option) => {
                const active = daysFilter === option.value;
                return (
                  <Link
                    key={option.value}
                    href={buildFilterHref(platformFilter, option.value)}
                    aria-current={active ? "true" : undefined}
                    className={`inline-flex min-h-7 items-center rounded-lg px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                      active
                        ? "bg-subtle text-copy-primary"
                        : "text-copy-muted hover:text-copy-primary"
                    }`}
                  >
                    {option.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* 4-Card Performance Summary */}
          <section aria-label="Performance summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Total views gained</p>
                <TrendingUp className="size-4 text-brand" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
                {totalViewsGained.toLocaleString("en-ET")}
              </p>
              <p className="mt-1 text-xs text-copy-muted">Above baseline on approved clips</p>
            </div>

            <div className="rounded-2xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Total earned</p>
                <Coins className="size-4 text-brand" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
                {formatEtb(totalEarnedSantim)}
              </p>
              <p className="mt-1 text-xs text-copy-muted">Settled + est. pending</p>
            </div>

            <div className="rounded-2xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Submissions</p>
                <Video className="size-4 text-copy-muted" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
                {totalSubmissions.toLocaleString("en-ET")}
              </p>
              <p className="mt-1 text-xs text-copy-muted">
                {platformFilter === "ALL" ? "Across all platforms" : `On ${PLATFORM_OPTIONS.find((p) => p.value === platformFilter)?.label}`}
              </p>
            </div>

            <div className="rounded-2xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Approved</p>
                <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-copy-primary">
                {approvedCount.toLocaleString("en-ET")}
              </p>
              <p className="mt-1 text-xs text-copy-muted">
                {totalSubmissions > 0 ? `${approvalRatePct}% approval rate` : "No submissions in range"}
              </p>
            </div>
          </section>
        </>
      )}

      {submissions.length === 0 ? (
        <div className="border-y border-surface-border py-16 text-center">
          <Video className="mx-auto size-8 text-copy-muted" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-bold text-copy-primary">No clips submitted yet</h2>
          <p className="mt-2 text-sm text-copy-secondary">Choose a live campaign and submit a post from a linked account.</p>
          <Link href="/discover" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-on-brand hover:bg-brand-hover">
            Browse campaigns <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : filteredSubmissions.length === 0 ? (
        <div className="rounded-2xl border border-surface-border bg-surface py-12 text-center">
          <p className="text-sm font-semibold text-copy-primary">No clips match the selected filters.</p>
          <p className="mt-1 text-xs text-copy-muted">Try switching the platform or expanding the timeframe.</p>
          <Link href="/clips" className="mt-4 inline-flex min-h-9 items-center rounded-xl border border-surface-border px-3 text-xs font-semibold text-copy-primary hover:bg-subtle">
            Reset filters
          </Link>
        </div>
      ) : (
        <div className="space-y-9 pt-2">
          {groups.map((group) => {
            const items = enrichedSubmissions.filter(({ submission }) => submission.status === group.status);
            return (
              <section key={group.status} aria-labelledby={`clips-${group.status}`}>
                <div className="flex items-baseline justify-between border-b border-surface-border pb-3">
                  <h2 id={`clips-${group.status}`} className={`text-lg font-bold ${group.tone}`}>{group.title}</h2>
                  <span className="font-mono text-sm tabular-nums text-copy-muted">{items.length}</span>
                </div>
                {items.length > 0 ? (
                  <ul className="divide-y divide-border-subtle">
                    {items.map(({ submission, liveEstimate, displayedSantim }) => (
                      <li key={submission.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                        <div className="min-w-0">
                          <Link href={`/campaigns/${submission.campaign.id}`} className="text-sm font-semibold text-copy-primary hover:text-brand">
                            {submission.campaign.title}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-copy-muted">
                            <span>{submission.platform}</span>
                            <time dateTime={submission.submittedAt.toISOString()}>{submission.submittedAt.toLocaleDateString("en-ET", { year: "numeric", month: "short", day: "numeric" })}</time>
                            {submission.baselineViews !== null && <span>{submission.baselineViews.toLocaleString("en-ET")} baseline views</span>}
                          </div>
                          {submission.status === "APPROVED" && liveEstimate && (
                            <div className="mt-3 max-w-md space-y-1.5 rounded-xl border border-surface-border bg-subtle/40 p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-copy-primary">
                                  <TrendingUp className="size-3.5 text-brand" aria-hidden="true" />
                                  {liveEstimate.currentViews.toLocaleString("en-ET")} verified views
                                  {liveEstimate.gainedViews > 0 && (
                                    <span className="text-brand">(+{liveEstimate.gainedViews.toLocaleString("en-ET")})</span>
                                  )}
                                </span>
                                <span className="font-mono text-copy-muted">
                                  {liveEstimate.meetsMinViews
                                    ? submission.campaign.fundingMode === "UNFUNDED"
                                      ? "Community · Just for Love"
                                      : "Eligible for payout"
                                    : `${liveEstimate.viewsRemaining.toLocaleString("en-ET")} to min (${submission.campaign.minViews.toLocaleString("en-ET")})`}
                                </span>
                              </div>
                              <div
                                role="progressbar"
                                aria-label="Minimum views progress"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={liveEstimate.minViewsProgressPct}
                                className="h-1.5 overflow-hidden rounded-full bg-surface"
                              >
                                <div
                                  className={`h-full rounded-full ${liveEstimate.meetsMinViews ? "bg-success" : "bg-brand"}`}
                                  style={{ width: `${liveEstimate.minViewsProgressPct}%` }}
                                />
                              </div>
                            </div>
                          )}
                          {submission.status === "REJECTED" && (
                            <div className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-error/25 bg-error/5 p-3">
                              <p className="min-w-0 flex-1 text-sm leading-6 text-error">{submission.rejectionReason || "No written rejection reason was provided."}</p>
                              <Link href={`/appeals?submissionId=${encodeURIComponent(submission.id)}`} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-error/30 px-3 text-sm font-semibold text-error hover:bg-error/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error">
                                Appeal
                              </Link>
                            </div>
                          )}
                          {submission.status === "SETTLED" && (
                            <p className="mt-2 text-sm text-copy-secondary">Final views: <strong className="font-mono tabular-nums text-copy-primary">{(submission.finalViews ?? 0).toLocaleString("en-ET")}</strong></p>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                          {((submission.status === "APPROVED" && (liveEstimate?.currentViews ?? 0) >= 10_000) ||
                            (submission.status === "SETTLED" && (submission.finalViews ?? 0) >= 10_000)) && (
                            <ShareMilestoneButton
                              campaignTitle={submission.campaign.title}
                              platform={submission.platform}
                              views={
                                submission.status === "SETTLED"
                                  ? submission.finalViews ?? 0
                                  : liveEstimate?.currentViews ?? 0
                              }
                            />
                          )}
                          <a href={submission.postUrl} target="_blank" rel="noreferrer" aria-label="Open submitted post" className="inline-flex size-9 items-center justify-center rounded-lg border border-surface-border text-copy-secondary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                            <ExternalLink className="size-4" aria-hidden="true" />
                          </a>
                          <div className="min-w-24 text-right">
                            {submission.campaign.fundingMode === "UNFUNDED" ? (
                              <span className="inline-flex items-center rounded-lg bg-rose-500/12 px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                                Just for Love
                              </span>
                            ) : (
                              <>
                                <span className="block font-mono text-sm font-semibold tabular-nums text-copy-primary">{formatEtb(displayedSantim)}</span>
                                {submission.status === "APPROVED" && (
                                  <span className="block text-[11px] text-copy-muted">Est. pending</span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-4 text-sm text-copy-muted">No clips in this status.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
