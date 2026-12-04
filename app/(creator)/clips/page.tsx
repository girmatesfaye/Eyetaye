// Creator clips workspace showing live view progress, estimated pending earnings, and settlement history.
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, ExternalLink, TrendingUp, Video } from "lucide-react";
import type { SubmissionStatus } from "@prisma/client";
import { ShareMilestoneButton } from "@/components/clips/share-milestone-button";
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

export default function ClipsPage() {
  return (
    <Suspense fallback={<p className="py-12 text-sm text-copy-muted">Loading your clips…</p>}>
      <ClipsContent />
    </Suspense>
  );
}

async function ClipsContent() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=%2Fclips");
  if (session.role !== "CREATOR") redirect("/discover");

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
          minViews: true,
          flatFeeSantim: true,
          cpmSantim: true,
          capPerPostSantim: true,
        },
      },
    },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-10">
      <header className="flex flex-col gap-4 border-b border-surface-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-copy-muted">Creator workspace</p>
          <h1 className="mt-1 text-3xl font-bold text-copy-primary">My clips</h1>
        </div>
        <Link href="/discover" className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-surface-border px-3 text-sm font-semibold text-copy-primary hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:self-auto">
          Find a campaign <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </header>

      {submissions.length === 0 ? (
        <div className="border-y border-surface-border py-16 text-center">
          <Video className="mx-auto size-8 text-copy-muted" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-bold text-copy-primary">No clips submitted yet</h2>
          <p className="mt-2 text-sm text-copy-secondary">Choose a live campaign and submit a post from a linked account.</p>
          <Link href="/discover" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-on-brand hover:bg-brand-hover">
            Browse campaigns <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="space-y-9">
          {groups.map((group) => {
            const items = submissions.filter((submission) => submission.status === group.status);
            return (
              <section key={group.status} aria-labelledby={`clips-${group.status}`}>
                <div className="flex items-baseline justify-between border-b border-surface-border pb-3">
                  <h2 id={`clips-${group.status}`} className={`text-lg font-bold ${group.tone}`}>{group.title}</h2>
                  <span className="font-mono text-sm tabular-nums text-copy-muted">{items.length}</span>
                </div>
                {items.length > 0 ? (
                  <ul className="divide-y divide-border-subtle">
                    {items.map((submission) => {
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
                      return (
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
                                      ? "Eligible for payout"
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
                              <span className="block font-mono text-sm font-semibold tabular-nums text-copy-primary">{formatEtb(displayedSantim)}</span>
                              {submission.status === "APPROVED" && (
                                <span className="block text-[11px] text-copy-muted">Est. pending</span>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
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