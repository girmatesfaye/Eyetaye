import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicReportView } from "@/components/reports/public-report-view";
import { isTransientDatabaseConnectionError } from "@/lib/campaigns/public";
import { getPublicCampaignReport } from "@/lib/reports/public-report";
import { formatEtb } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ publicReportToken: string }>;
}): Promise<Metadata> {
  const { publicReportToken } = await params;

  try {
    const report = await getPublicCampaignReport(publicReportToken);
    if (!report) {
      return {
        title: "Campaign Report Not Found | Eyetaye",
      };
    }

    const title = `${report.campaign.brandName} — ${report.campaign.title} | Eyetaye Report`;
    const description = `${report.metrics.totalVerifiedViews.toLocaleString("en-ET")} verified views across ${report.metrics.totalApprovedClips} clips (${formatEtb(report.metrics.budgetSpentSantim)} spent of ${formatEtb(report.metrics.budgetSantim)}).`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "website",
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
      },
    };
  } catch {
    return {
      title: "Campaign Report | Eyetaye",
    };
  }
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ publicReportToken: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-base px-4 py-10">
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="h-24 animate-pulse rounded-2xl bg-subtle/60" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="h-24 animate-pulse rounded-2xl bg-subtle/60" />
              <div className="h-24 animate-pulse rounded-2xl bg-subtle/60" />
              <div className="h-24 animate-pulse rounded-2xl bg-subtle/60" />
              <div className="h-24 animate-pulse rounded-2xl bg-subtle/60" />
            </div>
            <div className="h-56 animate-pulse rounded-2xl bg-subtle/60" />
          </div>
        </div>
      }
    >
      <PublicReportContent params={params} />
    </Suspense>
  );
}

async function PublicReportContent({
  params,
}: {
  params: Promise<{ publicReportToken: string }>;
}) {
  const { publicReportToken } = await params;

  let report;
  try {
    report = await getPublicCampaignReport(publicReportToken);
  } catch (error) {
    if (!isTransientDatabaseConnectionError(error)) {
      throw error;
    }

    return (
      <main className="flex min-h-screen items-center justify-center bg-base px-4">
        <section
          role="status"
          className="w-full max-w-md rounded-2xl border border-warning/40 bg-surface p-6 text-center"
        >
          <h1 className="text-lg font-bold text-copy-primary">
            Campaign report is temporarily unavailable
          </h1>
          <p className="mt-2 text-sm leading-6 text-copy-secondary">
            We couldn&apos;t load this report right now. Please try again in a moment.
          </p>
          <a
            href={`/report/${encodeURIComponent(publicReportToken)}`}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover"
          >
            Try again
          </a>
        </section>
      </main>
    );
  }

  if (!report) {
    notFound();
  }

  return <PublicReportView report={report} />;
}

