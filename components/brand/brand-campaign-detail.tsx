"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  ExternalLink,
  ImageIcon,
  Pencil,
  Plus,
  Send,
  Share2,
  Wallet,
  X,
} from "lucide-react";
import type { CampaignFundingMode, CampaignType, ModerationMode, SocialPlatform } from "@prisma/client";
import type { BrandCampaignLifecycleStage } from "@/lib/brand/campaigns-math";
import { BrandStageBadge } from "@/components/brand/campaign-status-badge";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { formatEtb, cn } from "@/lib/utils";

export interface BrandCampaignDetailData {
  id: string;
  title: string;
  brief: string;
  assetsUrl: string | null;
  exampleVideoUrl: string | null;
  coverImageUrl: string | null;
  type: CampaignType;
  fundingMode?: CampaignFundingMode;
  perksSummary?: string | null;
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
  maxSubsPerDay: number | null;
  categories: string[];
  languages: string[];
  platforms: SocialPlatform[];
  dosRules?: string[];
  dontsRules?: string[];
  requiresBioLink?: boolean;
  bioLinkUrl?: string | null;
  references?: Array<{ id: string; label: string; url: string; position: number }>;
  brand?: {
    id: string;
    name: string;
    website: string | null;
  };
  rightsConfirmedAt: string | null;
  endsAt: string;
  createdAt: string;
  publicReportPath: string;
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

export function BrandCampaignDetail({
  campaign,
  availableBrandCreditSantim = 0,
}: {
  campaign: BrandCampaignDetailData;
  availableBrandCreditSantim?: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const checkoutSessionId = searchParams.get("checkout_session");
  const [rightsChecked, setRightsChecked] = useState(Boolean(campaign.rightsConfirmedAt));
  const [submitting, setSubmitting] = useState(false);
  // Tracks loading state while creating a JamiDev online checkout session.
  const [startingCheckout, setStartingCheckout] = useState(false);
  const [applyingCredit, setApplyingCredit] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!checkoutSessionId || campaign.funding.depositVerified) return;
    let cancelled = false;
    let attempts = 0;

    async function pollStatus() {
      if (cancelled) return;
      setCheckingPayment(true);
      try {
        const res = await fetch(
          `/api/brand/campaigns/${encodeURIComponent(campaign.id)}/checkout-status?sessionId=${encodeURIComponent(checkoutSessionId ?? "")}`,
          { cache: "no-store" },
        );
        const data = (await res.json().catch(() => null)) as {
          campaignStatus?: string;
          checkoutStatus?: string;
          orderStatus?: string;
        } | null;

        if (!cancelled && res.ok && data) {
          const isPaid =
            data.orderStatus === "COMPLETED" ||
            data.orderStatus === "PAID" ||
            data.checkoutStatus === "COMPLETED" ||
            data.campaignStatus === "LIVE";
          if (isPaid) {
            toast.success("Payment confirmed.");
            router.replace(`/brand/campaigns/${campaign.id}`);
            router.refresh();
            return;
          }
        }
      } catch {
        // Retry silently while webhook settles.
      }
      attempts += 1;
      if (!cancelled && attempts < 8) {
        setTimeout(() => void pollStatus(), 2500);
      } else if (!cancelled) {
        setCheckingPayment(false);
      }
    }

    void pollStatus();
    return () => {
      cancelled = true;
    };
  }, [checkoutSessionId, campaign.id, campaign.funding.depositVerified, router]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      toast.error("Unable to copy to clipboard.");
    }
  }

  // Applies available Brand Credit toward an unfunded or partially funded campaign.
  async function handleApplyBrandCredit() {
    setError(null);
    setApplyingCredit(true);
    try {
      const res = await fetch(
        `/api/brand/campaigns/${encodeURIComponent(campaign.id)}/apply-credit`,
        { method: "POST" },
      );
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        appliedSantim?: number;
        fullyFunded?: boolean;
        publishedLive?: boolean;
      } | null;
      if (!res.ok) {
        setError(data?.error ?? "Unable to apply Brand Credit.");
        return;
      }
      toast.success(
        data?.publishedLive
          ? "Brand Credit applied — campaign is now live!"
          : data?.fullyFunded
            ? "Brand Credit applied — campaign is fully funded."
            : `Applied ${formatEtb(data?.appliedSantim ?? 0)} from Brand Credit.`,
      );
      router.refresh();
    } catch {
      setError("Network error while applying Brand Credit.");
    } finally {
      setApplyingCredit(false);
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
      toast.success(
        campaign.stage === "CHANGES_REQUESTED"
          ? "Campaign resubmitted for review."
          : "Campaign submitted for review.",
        { duration: 5000 },
      );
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
  const coverUrl =
    campaign.coverImageUrl &&
      (campaign.coverImageUrl.startsWith("https://") ||
        campaign.coverImageUrl.startsWith("http://") ||
        campaign.coverImageUrl.startsWith("/"))
      ? campaign.coverImageUrl
      : null;
  const dosRules = campaign.dosRules ?? [];
  const dontsRules = campaign.dontsRules ?? [];
  const isUnfunded = campaign.fundingMode === "UNFUNDED";
  const platformLabels: Record<SocialPlatform, string> = {
    TIKTOK: "TikTok",
    INSTAGRAM: "Instagram Reels",
    YOUTUBE: "YouTube Shorts",
  };

  return (
    <div className="space-y-8">
      <header className="space-y-4">
        {/* Hero Banner */}
        <div className="relative aspect-[16/9] min-h-[200px] max-h-[300px] w-full overflow-hidden rounded-2xl border border-surface-border bg-midnight">
          {coverUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={coverUrl}
              alt={campaign.title}
              className="size-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0F3D3E] via-[#101B1D] to-[#0A0F14]">
              <div
                className="absolute -right-16 -top-16 size-64 rounded-full bg-brand/20 blur-3xl"
                aria-hidden="true"
              />
              <div className="absolute right-6 bottom-6 hidden items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/75 backdrop-blur-md sm:inline-flex">
                <ImageIcon className="size-3.5" aria-hidden="true" />
                No cover banner uploaded
              </div>
            </div>
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15"
            aria-hidden="true"
          />

          <div className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <BrandStageBadge stage={campaign.stage} />
              {isUnfunded ? (
                <span className="rounded-lg bg-brand/90 px-2.5 py-1 text-xs font-bold text-on-brand backdrop-blur-sm">
                  Community · Just for Love
                </span>
              ) : null}
              <span className="rounded-lg bg-black/55 px-2.5 py-1 text-xs font-bold capitalize text-white backdrop-blur-sm">
                {campaign.type.toLowerCase()}
              </span>
              <span className="rounded-lg bg-black/55 px-2.5 py-1 text-xs font-semibold text-white/90 backdrop-blur-sm">
                {campaign.moderationMode === "AUTO" ? "Auto-approve" : "Manual review"}
              </span>
            </div>
            <span className="rounded-lg bg-black/65 px-2.5 py-1 font-mono text-xs font-semibold text-white backdrop-blur-sm">
              Ends {endDateFormatted}
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
            {(campaign.brand?.name || campaign.categories.length > 0) && (
              <p className="text-xs font-semibold text-white/85 sm:text-sm">
                {campaign.brand?.name}
                {campaign.brand?.name && campaign.categories.length > 0 ? (
                  <span className="mx-1.5 text-white/50">·</span>
                ) : null}
                {campaign.categories.join(" · ")}
              </p>
            )}
            <h1 className="mt-1.5 max-w-3xl break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {campaign.title}
            </h1>
          </div>
        </div>

        {(campaign.canEdit || campaign.canSubmit || campaign.stage === "REJECTED") && (
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
            {campaign.canEdit ? (
              <Button asChild variant="outline" className="min-h-11 w-full rounded-xl sm:w-auto">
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
                className="min-h-11 w-full rounded-xl bg-brand text-on-brand hover:bg-brand-hover sm:w-auto"
              >
                {submitting ? (
                  <Loading size="sm" aria-hidden="true" />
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
                className="min-h-11 w-full rounded-xl bg-brand text-on-brand hover:bg-brand-hover sm:w-auto"
              >
                <Link href="/brand/campaigns/new">
                  <Plus className="size-4" aria-hidden="true" />
                  Create new draft
                </Link>
              </Button>
            ) : null}
          </div>
        )}
      </header>

      <section
        aria-label="Campaign summary"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-surface-border bg-border-subtle lg:grid-cols-4"
      >
        <div className="bg-surface p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            {isUnfunded ? "Funding mode" : "Verified funding"}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {isUnfunded ? "Partner Pass" : formatEtb(campaign.funding.verifiedFundingSantim)}
          </p>
          <p className="mt-1 font-mono text-xs text-copy-secondary tabular-nums">
            {isUnfunded
              ? "No cash budget required"
              : `of ${formatEtb(campaign.funding.budgetSantim)} budget`}
          </p>
        </div>

        <div className="bg-surface p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            {isUnfunded ? "Creator reward" : "Total spent"}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {isUnfunded ? "Just for Love" : formatEtb(campaign.performance.spentSantim)}
          </p>
          <p className="mt-1 font-mono text-xs text-copy-secondary tabular-nums">
            {isUnfunded
              ? "Unpaid community UGC"
              : `${campaign.performance.utilizationPct}% utilized`}
          </p>
        </div>

        <div className="bg-surface p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            Verified views
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {campaign.performance.verifiedViews.toLocaleString("en-ET")}
          </p>
          <p className="mt-1 text-xs text-copy-secondary tabular-nums">
            {campaign.performance.activeCreators} active {campaign.performance.activeCreators === 1 ? "creator" : "creators"}
          </p>
        </div>

        <div className="bg-surface p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
            Submissions
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary">
            {campaign.performance.approvedSubmissions}
          </p>
          <p className="mt-1 text-xs text-copy-secondary tabular-nums">
            approved of {campaign.performance.totalSubmissions} total
          </p>
        </div>
      </section>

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
        campaign.stage === "REJECTED" || campaign.stage === "CHANGES_REQUESTED" ? (
          <section
            aria-label={campaign.stage === "REJECTED" ? "Rejection reason" : "Changes requested"}
            className={cn(
              "rounded-2xl border px-5 py-4",
              campaign.stage === "REJECTED"
                ? "border-state-error/40 bg-state-error/10"
                : "border-state-warning/40 bg-state-warning/10",
            )}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className={cn(
                  "mt-0.5 size-5 shrink-0",
                  campaign.stage === "REJECTED" ? "text-state-error" : "text-state-warning",
                )}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h2
                  className={cn(
                    "text-xs font-bold uppercase tracking-wider",
                    campaign.stage === "REJECTED" ? "text-state-error" : "text-state-warning",
                  )}
                >
                  {campaign.stage === "REJECTED" ? "Rejection reason" : "Changes requested"}
                </h2>
                <p className="mt-1 text-sm font-medium leading-6 text-copy-primary">
                  {campaign.reviewNote}
                </p>
              </div>
            </div>
          </section>
        ) : (
          <section
            aria-label="Message from eyeta"
            className="flex items-center gap-3.5 rounded-2xl border border-brand/25 bg-brand-dim/70 px-4 py-3.5"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand">
              <CheckCircle2 className="size-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-brand">Message from eyeta</p>
              <p className="mt-0.5 text-sm leading-6 text-copy-primary">
                {campaign.reviewNote}
              </p>
            </div>
          </section>
        )
      ) : null}

      <div className={cn("grid gap-6", campaign.stage === "LIVE" || campaign.stage === "SETTLING" || campaign.stage === "CLOSED" ? "lg:grid-cols-2" : "")}>
        <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">
              {isUnfunded ? "Community Partner Pass" : "Funding"}
            </h2>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-0.5 text-xs font-semibold",
                isUnfunded || campaign.funding.depositVerified
                  ? "border-state-success/40 bg-state-success/10 text-state-success"
                  : "border-state-warning/40 bg-state-warning/10 text-state-warning",
              )}
            >
              {isUnfunded ? (
                <>
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Free · Partner Pass
                </>
              ) : campaign.funding.depositVerified ? (
                <>
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Payment verified
                </>
              ) : (
                "Payment not verified"
              )}
            </span>
          </div>

          {isUnfunded ? (
            <div className="space-y-3 text-sm">
              {campaign.perksSummary ? (
                <div className="rounded-xl border border-border-subtle bg-base p-3.5">
                  <p className="text-xs font-semibold text-copy-muted">Community perks</p>
                  <p className="mt-1 text-sm text-copy-primary">{campaign.perksSummary}</p>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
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
                Campaigns are funded using your available Brand Credit or JamiDev online checkout. Any unspent budget at campaign close is returned to your Brand Credit.
              </p>

              {checkingPayment && !campaign.funding.depositVerified && (
                <div className="flex items-center gap-2.5 rounded-xl border border-brand/30 bg-brand-dim/20 px-4 py-3 text-xs font-medium text-copy-primary">
                  <Loading size="sm" className="text-brand" aria-hidden="true" />
                  Confirming your payment with JamiDev...
                </div>
              )}

              {(campaign.stage === "DRAFT" ||
                campaign.stage === "AWAITING_DEPOSIT" ||
                campaign.stage === "CHANGES_REQUESTED") &&
                !campaign.funding.depositVerified && (
                  <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand/30 bg-brand-dim/30 p-5">
                    <div>
                      <p className="text-sm font-bold text-copy-primary">
                        {campaign.stage === "DRAFT"
                          ? "Fund campaign to submit for review"
                          : campaign.stage === "CHANGES_REQUESTED"
                            ? "Fund remaining balance before resubmitting"
                            : "Ready to launch — payment required"}
                      </p>
                      <p className="mt-0.5 text-xs text-copy-secondary">
                        Pay the remaining {formatEtb(Math.max(0, campaign.funding.budgetSantim - campaign.funding.verifiedFundingSantim))} campaign balance using Brand Credit or JamiDev checkout. Any excess is credited to your Brand Wallet.
                      </p>
                    </div>
                    <div className="flex w-full flex-col-reverse gap-2.5 sm:w-auto sm:flex-row sm:items-center">
                      {availableBrandCreditSantim > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={applyingCredit || startingCheckout}
                          onClick={() => void handleApplyBrandCredit()}
                          className="min-h-11 w-full rounded-xl sm:w-auto"
                        >
                          {applyingCredit ? (
                            <>
                              <Loading size="sm" aria-hidden="true" />
                              Applying credit...
                            </>
                          ) : (
                            <>
                              <Wallet className="size-4" aria-hidden="true" />
                              Apply Brand Credit ({formatEtb(Math.min(availableBrandCreditSantim, Math.max(0, campaign.funding.budgetSantim - campaign.funding.verifiedFundingSantim)))})
                            </>
                          )}
                        </Button>
                      )}
                      <Button
                        type="button"
                        disabled={startingCheckout || applyingCredit}
                        onClick={() => void handleOnlineCheckout()}
                        className="min-h-11 w-full rounded-xl bg-brand text-on-brand hover:bg-brand-hover sm:w-auto"
                      >
                        {startingCheckout ? (
                          <>
                            <Loading size="sm" aria-hidden="true" />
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
                  </section>
                )}
            </>
          )}

        </section>

        {(campaign.stage === "LIVE" || campaign.stage === "SETTLING" || campaign.stage === "CLOSED") ? <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-5">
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
              <p className="text-xs text-copy-muted">
                {isUnfunded ? "Mode" : "Utilization"}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums">
                {isUnfunded ? "Free" : `${campaign.performance.utilizationPct}%`}
              </p>
            </div>
          </div>

          {!isUnfunded ? (
            <>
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
                <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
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
                    <dt className="text-xs text-copy-muted">Returned to Brand Credit</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                      {campaign.settlement.brandRefundSantim === null
                        ? "Pending close"
                        : formatEtb(campaign.settlement.brandRefundSantim)}
                    </dd>
                  </div>
                </dl>
              </div>
            </>
          ) : (
            <p className="border-t border-border-subtle pt-4 text-xs text-copy-muted">
              Community campaign — no creator cash payouts, platform fees, or Brand Credit refunds apply.
            </p>
          )}
        </section> : null}
      </div>

      <details open={campaign.stage === "LIVE" || campaign.stage === "SETTLING" || campaign.stage === "CLOSED"} className="group rounded-2xl border border-surface-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-6">
          <section><strong className="block text-lg">Campaign setup</strong><small className="mt-1 block text-copy-muted">More campaign settings</small></section>
          <span className="text-sm font-semibold text-brand group-open:hidden">Show details</span>
          <span className="hidden text-sm font-semibold text-brand group-open:inline">Hide details</span>
        </summary>
        <div className="space-y-6 border-t border-surface-border p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Campaign specification</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {(campaign.platforms.length > 0
                ? campaign.platforms
                : (["TIKTOK", "INSTAGRAM", "YOUTUBE"] as SocialPlatform[])
              ).map((platform) => (
                <span
                  key={platform}
                  className="rounded-lg border border-border-subtle bg-base px-2.5 py-1 text-xs font-semibold text-copy-secondary"
                >
                  {platformLabels[platform] ?? platform}
                </span>
              ))}
              {campaign.categories.map((category) => (
                <span
                  key={category}
                  className="rounded-lg border border-brand/20 bg-brand-dim px-2.5 py-1 text-xs font-semibold text-brand"
                >
                  {category}
                </span>
              ))}
              {campaign.languages.map((language) => (
                <span
                  key={language}
                  className="rounded-lg border border-border-subtle bg-subtle px-2.5 py-1 text-xs font-medium text-copy-muted"
                >
                  {language}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-copy-muted">Creative brief</p>
            <p className="whitespace-pre-wrap text-sm leading-6 text-copy-secondary">
              {campaign.brief}
            </p>
          </div>

          <div className="grid gap-4 border-t border-border-subtle pt-5 sm:grid-cols-2">
            <div className="rounded-xl border border-border-subtle bg-base p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-copy-primary">
                <Check className="size-4 text-state-success" aria-hidden="true" />
                Do
              </h3>
              {dosRules.length > 0 ? (
                <ul className="mt-2.5 space-y-1.5 text-sm leading-6 text-copy-secondary">
                  {dosRules.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-state-success" aria-hidden="true" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-copy-muted">No specific Do rules added.</p>
              )}
            </div>

            <div className="rounded-xl border border-border-subtle bg-base p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-copy-primary">
                <X className="size-4 text-state-error" aria-hidden="true" />
                Don&apos;t
              </h3>
              {dontsRules.length > 0 ? (
                <ul className="mt-2.5 space-y-1.5 text-sm leading-6 text-copy-secondary">
                  {dontsRules.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-state-error" aria-hidden="true" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-copy-muted">No specific Don&apos;t rules added.</p>
              )}
            </div>
          </div>

          <dl className="grid gap-4 border-t border-border-subtle pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {!isUnfunded ? (
              <>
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
              </>
            ) : (
              <div className="sm:col-span-2">
                <dt className="text-xs text-copy-muted">Community perks</dt>
                <dd className="mt-0.5 font-semibold text-copy-primary">
                  {campaign.perksSummary || "No extra perks listed (Just for Love)"}
                </dd>
              </div>
            )}
            {!isUnfunded ? (
              <div>
                <dt className="text-xs text-copy-muted">Min views / post</dt>
                <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                  {campaign.minViews.toLocaleString("en-ET")}
                </dd>
              </div>
            ) : null}
            {!isUnfunded ? (
              <>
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
              </>
            ) : null}
            <div>
              <dt className="text-xs text-copy-muted">Max submissions / day</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                {campaign.maxSubsPerDay !== null
                  ? campaign.maxSubsPerDay.toLocaleString("en-ET")
                  : "No daily limit"}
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
            <div>
              <dt className="text-xs text-copy-muted">Example video</dt>
              <dd className="mt-0.5 truncate font-semibold">
                {campaign.exampleVideoUrl ? (
                  <a
                    href={campaign.exampleVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand hover:underline"
                  >
                    Open example video
                  </a>
                ) : (
                  "Not provided"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-copy-muted">Link in bio requirement</dt>
              <dd className="mt-0.5 truncate font-semibold">
                {campaign.requiresBioLink && campaign.bioLinkUrl ? (
                  <a
                    href={campaign.bioLinkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand hover:underline"
                  >
                    {campaign.bioLinkUrl}
                  </a>
                ) : (
                  "Not required"
                )}
              </dd>
            </div>
          </dl>

          {campaign.references && campaign.references.length > 0 ? (
            <div className="mt-4 border-t border-surface-border pt-4">
              <p className="text-xs font-semibold text-copy-muted">
                Reference materials ({campaign.references.length})
              </p>
              <ol className="mt-2 space-y-1.5 text-sm">
                {campaign.references.map((ref, idx) => (
                  <li key={ref.id} className="flex items-center gap-2">
                    <span className="font-mono text-xs text-copy-muted">{idx + 1}.</span>
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate font-semibold text-brand hover:underline"
                    >
                      {ref.label}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      </details>
    </div>
  );
}

