"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
// Renders leftover-budget Brand Credit and manual refund options for closed campaigns.
import { BrandLeftoverBudgetCard } from "@/components/brand/brand-leftover-budget-card";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clipboard,
  ExternalLink,
  LoaderCircle,
  Pencil,
  Plus,
  Send,
  Share2,
} from "lucide-react";
import type { CampaignType, ModerationMode, SocialPlatform } from "@prisma/client";
import type { BankTransferInstructions } from "@/lib/brand/bank-instructions";
import type { BrandCampaignLifecycleStage } from "@/lib/brand/campaigns-math";
import {
  BrandStageBadge,
  getBrandStageMeta,
} from "@/components/brand/campaign-status-badge";
import { Button } from "@/components/ui/button";
import { formatEtb, cn } from "@/lib/utils";

export interface BrandCampaignDetailData {
  id: string;
  title: string;
  brief: string;
  assetsUrl: string | null;
  coverImageUrl: string | null;
  type: CampaignType;
  moderationMode: ModerationMode;
  stage: BrandCampaignLifecycleStage;
  canEdit: boolean;
  canSubmit: boolean;
  reviewNote: string | null;
  reviewedAt: string | null;
  budgetSantim: number;
  spentSantim: number;
  platformFeePercent: number;
  isFeeLocked?: boolean;
  cpmSantim: number | null;
  flatFeeSantim: number;
  minViews: number;
  capPerPostSantim: number | null;
  capPerCreatorSantim: number | null;
  minEtSharePct: number;
  maxSubsPerDay: number | null;
  categories: string[];
  languages: string[];
  platforms: SocialPlatform[];
  rightsConfirmedAt: string | null;
  endsAt: string;
  createdAt: string;
  publicReportPath: string;
  bankInstructions: BankTransferInstructions;
  funding: {
    depositRefCode: string;
    budgetSantim: number;
    verifiedFundingSantim: number;
    depositVerified: boolean;
  };
  performance: {
    totalSubmissions: number;
    approvedSubmissions: number;
    activeCreators: number;
    verifiedViews: number;
    spentSantim: number;
    utilizationPct: number;
  };
  settlement: {
    isSettled: boolean;
    creatorPayoutsSantim: number;
    platformFeeSantim: number;
    brandRefundSantim: number | null;
    totalSettledSpendSantim: number;
  };
}

const LIFECYCLE_STEPS: { key: string; label: string }[] = [
  { key: "DRAFT", label: "Draft" },
  { key: "SUBMITTED", label: "In review" },
  { key: "AWAITING_DEPOSIT", label: "Approved & funding" },
  { key: "LIVE", label: "Live" },
  { key: "CLOSED", label: "Settled" },
];

function getStepIndex(stage: BrandCampaignLifecycleStage): number {
  if (stage === "DRAFT" || stage === "CHANGES_REQUESTED") return 0;
  if (stage === "SUBMITTED" || stage === "REJECTED") return 1;
  if (stage === "AWAITING_DEPOSIT") return 2;
  if (stage === "LIVE" || stage === "SETTLING") return 3;
  return 4;
}

export function BrandCampaignDetail({
  campaign,
  jamiCheckoutEnabled = false,
}: {
  campaign: BrandCampaignDetailData;
  jamiCheckoutEnabled?: boolean;
}) {
  const router = useRouter();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [rightsChecked, setRightsChecked] = useState(Boolean(campaign.rightsConfirmedAt));
  const [submitting, setSubmitting] = useState(false);
  // Tracks loading state while creating a JamiDev online checkout session.
  const [startingCheckout, setStartingCheckout] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stageMeta = getBrandStageMeta(campaign.stage);
  const activeStepIndex = getStepIndex(campaign.stage);

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  // Starts a JamiDev hosted checkout session and redirects the brand to pay online.
  async function handleOnlineCheckout() {
    setError(null);
    setStartingCheckout(true);
    try {
      const res = await fetch(
        `/api/brand/campaigns/${encodeURIComponent(campaign.id)}/checkout`,
        { method: "POST" },
      );
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        checkoutUrl?: string;
      } | null;
      if (!res.ok || !data?.checkoutUrl) {
        setError(data?.error ?? "Unable to start online checkout.");
        return;
      }
      window.location.assign(data.checkoutUrl);
    } catch {
      setError("Network error while starting online checkout.");
    } finally {
      setStartingCheckout(false);
    }
  }

  async function handleSubmitForReview() {
    setError(null);
    if (!rightsChecked) {
      setError("Confirm content rights and ownership before submitting for review.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/brand/campaigns/${encodeURIComponent(campaign.id)}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rightsConfirmed: true }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not submit campaign for review.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const endDateFormatted = new Date(campaign.endsAt).toLocaleString("en-ET", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 border-b border-surface-border pb-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <BrandStageBadge stage={campaign.stage} />
            <span className="rounded-xl border border-border-subtle bg-subtle px-2.5 py-0.5 text-xs font-semibold text-copy-secondary">
              {campaign.type}
            </span>
            <span className="font-mono text-xs text-copy-muted">
              Ends {endDateFormatted}
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{campaign.title}</h1>
          <p className="max-w-2xl text-sm leading-6 text-copy-secondary">
            {stageMeta.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {campaign.canEdit ? (
            <Button asChild variant="outline" className="min-h-10 rounded-xl">
              <Link href={`/brand/campaigns/${campaign.id}/edit`}>
                <Pencil className="size-4" aria-hidden="true" />
                Edit draft
              </Link>
            </Button>
          ) : null}

          {campaign.canSubmit ? (
            <Button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitForReview()}
              className="min-h-10 rounded-xl bg-brand text-on-brand hover:bg-brand-hover"
            >
              {submitting ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-4" aria-hidden="true" />
              )}
              {campaign.stage === "CHANGES_REQUESTED"
                ? "Resubmit for review"
                : "Submit for review"}
            </Button>
          ) : null}

          {campaign.stage === "REJECTED" ? (
            <Button
              asChild
              className="min-h-10 rounded-xl bg-brand text-on-brand hover:bg-brand-hover"
            >
              <Link href="/brand/campaigns/new">
                <Plus className="size-4" aria-hidden="true" />
                Create new draft
              </Link>
            </Button>
          ) : null}
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-sm font-medium text-state-error"
        >
          {error}
        </div>
      ) : null}

      {campaign.canSubmit && !campaign.rightsConfirmedAt ? (
        <div className="rounded-2xl border border-state-warning/40 bg-state-warning/10 p-4">
          <label className="flex items-start gap-3 text-sm leading-6 text-copy-primary cursor-pointer">
            <input
              type="checkbox"
              checked={rightsChecked}
              onChange={(e) => setRightsChecked(e.target.checked)}
              className="mt-1 size-4 rounded border-surface-border accent-brand"
            />
            <span>
              Confirm content rights and ownership before submitting: our brand owns or licenses
              all assets provided for this campaign.
            </span>
          </label>
        </div>
      ) : null}

      {campaign.reviewNote && campaign.stage !== "SETTLING" && campaign.stage !== "CLOSED" ? (
        <section
          aria-label="Admin review note"
          className={cn(
            "rounded-2xl border p-5",
            campaign.stage === "REJECTED"
              ? "border-state-error/40 bg-state-error/10"
              : campaign.stage === "CHANGES_REQUESTED"
                ? "border-state-warning/40 bg-state-warning/10"
                : "border-surface-border bg-surface",
          )}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-copy-primary" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-copy-primary">Reviewer explanation</h2>
              <p className="mt-1 text-sm leading-6 text-copy-secondary">{campaign.reviewNote}</p>
            </div>
          </div>
        </section>
      ) : null}

      <section aria-label="Campaign lifecycle" className="rounded-2xl border border-surface-border bg-surface p-5">
        <ol className="grid gap-3 sm:grid-cols-5">
          {LIFECYCLE_STEPS.map((step, index) => {
            const reached = index <= activeStepIndex;
            const current = index === activeStepIndex;
            return (
              <li
                key={step.key}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-xs font-semibold",
                  current
                    ? "border-brand bg-brand-dim text-brand"
                    : reached
                      ? "border-border-subtle bg-subtle text-copy-primary"
                      : "border-border-subtle bg-base text-copy-muted",
                )}
              >
                <span className="font-mono">{index + 1}.</span> {step.label}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Bank transfer & funding</h2>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-0.5 text-xs font-semibold",
                campaign.funding.depositVerified
                  ? "border-state-success/40 bg-state-success/10 text-state-success"
                  : "border-state-warning/40 bg-state-warning/10 text-state-warning",
              )}
            >
              {campaign.funding.depositVerified ? (
                <>
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Deposit verified
                </>
              ) : (
                "Awaiting deposit verification"
              )}
            </span>
          </div>

          <div className="rounded-xl border border-border-subtle bg-base p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-copy-muted">Unique deposit reference code</p>
              <p className="mt-1 font-mono text-lg font-bold tracking-wide text-copy-primary">
                {campaign.funding.depositRefCode}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={() => void copyText("ref", campaign.funding.depositRefCode)}
            >
              {copiedKey === "ref" ? (
                <>
                  <Check className="size-4" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Clipboard className="size-4" aria-hidden="true" />
                  Copy code
                </>
              )}
            </Button>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-copy-muted">Bank</dt>
              <dd className="mt-0.5 font-semibold">{campaign.bankInstructions.bankName}</dd>
            </div>
            <div>
              <dt className="text-xs text-copy-muted">Branch</dt>
              <dd className="mt-0.5 font-semibold">{campaign.bankInstructions.branch}</dd>
            </div>
            <div>
              <dt className="text-xs text-copy-muted">Account name</dt>
              <dd className="mt-0.5 font-semibold">{campaign.bankInstructions.accountName}</dd>
            </div>
            <div>
              <dt className="text-xs text-copy-muted">Account number</dt>
              <dd className="mt-0.5 font-mono font-semibold">{campaign.bankInstructions.accountNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-copy-muted">Required budget</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                {formatEtb(campaign.funding.budgetSantim)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-copy-muted">Verified funding</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums text-brand">
                {formatEtb(campaign.funding.verifiedFundingSantim)}
              </dd>
            </div>
          </dl>

          <p className="text-xs leading-5 text-copy-muted">
            {campaign.bankInstructions.instructions}
          </p>

          {/* Shows JamiDev online payment option only when enabled in SystemSetting and campaign awaits deposit. */}
          {jamiCheckoutEnabled &&
            campaign.stage === "AWAITING_DEPOSIT" &&
            !campaign.funding.depositVerified && (
              <div className="border-t border-border-subtle pt-4">
                <Button
                  type="button"
                  disabled={startingCheckout}
                  onClick={() => void handleOnlineCheckout()}
                  className="w-full rounded-xl"
                >
                  {startingCheckout ? (
                    <>
                      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                      Redirecting to checkout...
                    </>
                  ) : (
                    <>
                      <ExternalLink className="size-4" aria-hidden="true" />
                      Pay Online (Telebirr / M-PESA / CBE)
                    </>
                  )}
                </Button>
              </div>
            )}
        </section>

        <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Performance & settlement</h2>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={() =>
                  void copyText(
                    "report",
                    `${window.location.origin}${campaign.publicReportPath}`,
                  )
                }
              >
                {copiedKey === "report" ? (
                  <>
                    <Check className="size-3.5" aria-hidden="true" />
                    Copied link
                  </>
                ) : (
                  <>
                    <Share2 className="size-3.5" aria-hidden="true" />
                    Share report
                  </>
                )}
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <Link href={campaign.publicReportPath} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  Public report
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border-subtle bg-base p-3">
              <p className="text-xs text-copy-muted">Verified views</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {campaign.performance.verifiedViews.toLocaleString("en-ET")}
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-base p-3">
              <p className="text-xs text-copy-muted">Approved clips</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {campaign.performance.approvedSubmissions}
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-base p-3">
              <p className="text-xs text-copy-muted">Active creators</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {campaign.performance.activeCreators}
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-base p-3">
              <p className="text-xs text-copy-muted">Utilization</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {campaign.performance.utilizationPct}%
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-copy-secondary">
              <span>Budget spent</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatEtb(campaign.performance.spentSantim)} / {formatEtb(campaign.budgetSantim)}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full bg-brand transition-all"
                style={{ width: `${campaign.performance.utilizationPct}%` }}
              />
            </div>
          </div>

          <div className="border-t border-border-subtle pt-4">
            <p className="text-xs font-semibold text-copy-muted">
              {campaign.settlement.isSettled
                ? "Final ledger settlement"
                : "Ledger settlement (populates at campaign close)"}
            </p>
            <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="text-xs text-copy-muted">Creator payouts</dt>
                <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                  {formatEtb(campaign.settlement.creatorPayoutsSantim)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-copy-muted">
                  Platform fee ({campaign.platformFeePercent}%)
                </dt>
                <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                  {formatEtb(campaign.settlement.platformFeeSantim)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-copy-muted">Unspent refund</dt>
                <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                  {campaign.settlement.brandRefundSantim === null
                    ? "Pending close"
                    : formatEtb(campaign.settlement.brandRefundSantim)}
                </dd>
              </div>
            </dl>
            <BrandLeftoverBudgetCard
              campaignId={campaign.id}
              status={campaign.settlement.brandRefundSantim !== null ? "CLOSED" : "OPEN"}
              brandRefundSantim={campaign.settlement.brandRefundSantim}
            />
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-5">
        <h2 className="text-lg font-bold">Campaign specification</h2>
        <div className="space-y-2">
          <p className="text-xs font-semibold text-copy-muted">Creative brief</p>
          <p className="whitespace-pre-wrap text-sm leading-6 text-copy-secondary">
            {campaign.brief}
          </p>
        </div>

        <dl className="grid gap-4 border-t border-border-subtle pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-copy-muted">CPM rate</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular-nums">
              {campaign.cpmSantim !== null ? `${formatEtb(campaign.cpmSantim)} / 1k` : "None"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-copy-muted">Flat fee / post</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular-nums">
              {formatEtb(campaign.flatFeeSantim)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-copy-muted">Min views / post</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular-nums">
              {campaign.minViews.toLocaleString("en-ET")}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-copy-muted">Min Ethiopia share</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular-nums">
              {campaign.minEtSharePct}%
            </dd>
          </div>
          <div>
            <dt className="text-xs text-copy-muted">Cap per post</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular-nums">
              {campaign.capPerPostSantim !== null
                ? formatEtb(campaign.capPerPostSantim)
                : "No cap"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-copy-muted">Cap per creator</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular-nums">
              {campaign.capPerCreatorSantim !== null
                ? formatEtb(campaign.capPerCreatorSantim)
                : "No cap"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-copy-muted">Platforms</dt>
            <dd className="mt-0.5 font-semibold">
              {campaign.platforms.length > 0 ? campaign.platforms.join(", ") : "All platforms"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-copy-muted">Assets link</dt>
            <dd className="mt-0.5 truncate font-semibold">
              {campaign.assetsUrl ? (
                <a
                  href={campaign.assetsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand hover:underline"
                >
                  Open assets pack
                </a>
              ) : (
                "Not provided"
              )}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

