"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Check,
  CheckCircle2,
  Clipboard,
  Clock3,
  ExternalLink,
  ImageIcon,
  Link2,
  LoaderCircle,
  Pencil,
  Send,
  Sparkles,
  WalletCards,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  formatTransferChannelLabel,
  isSafeHttpUrl,
  VERIFICATION_METHODS,
} from "@/lib/brand/transfer-proof";
import { cn, formatEtb, formatEtbInput } from "@/lib/utils";

export type AdminCampaignStatus = "DRAFT" | "LIVE" | "SETTLING" | "CLOSED";
export type AdminReviewStatus = "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED" | "APPROVED" | "REJECTED";
export type AdminCampaignType = "CLIPPING" | "MUSIC" | "LOGO" | "UGC";
export type AdminModerationMode = "MANUAL" | "AUTO";
export type AdminSocialPlatform = "TIKTOK" | "INSTAGRAM" | "YOUTUBE";

export type AdminPerson = {
  id: string;
  email: string | null;
  telegramUsername: string | null;
};

export type AdminTransferProof = {
  id: string;
  channel: string;
  bankTransactionId: string;
  receiptUrl: string | null;
  senderName: string | null;
  amountSantim: number;
  status: "SUBMITTED" | "NEEDS_CLARIFICATION" | "VERIFIED" | "REJECTED";
  adminNote: string | null;
  verificationMethod: string | null;
  reviewedByEmail: string | null;
  reviewedAt: string | null;
  createdAt: string;
  bankReceiptLookupUrl: string | null;
};

export type AdminWalletTopUpAudit = {
  id: string;
  channel: string | null;
  referenceCode: string;
  bankTransactionId: string | null;
  receiptUrl: string | null;
  senderName: string | null;
  amountSantim: number;
  status: string;
  adminNote: string | null;
  verificationMethod: string | null;
  reviewedByEmail: string | null;
  reviewedAt: string | null;
  createdAt: string;
  bankReceiptLookupUrl: string | null;
};

export type AdminCampaignDetail = {
  id: string;
  brandId: string;
  title: string;
  brief: string;
  assetsUrl: string | null;
  exampleVideoUrl: string | null;
  coverImageUrl: string | null;
  type: AdminCampaignType;
  status: AdminCampaignStatus;
  moderationMode: AdminModerationMode;
  reviewStatus: AdminReviewStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  closeReason: "ADMIN" | "SCHEDULED" | null;
  budgetSantim: number;
  spentSantim: number;
  platformFeePercent?: number;
  cpmSantim: number | null;
  flatFeeSantim: number;
  minViews: number;
  capPerPostSantim: number | null;
  capPerCreatorSantim: number | null;
  maxSubsPerDay: number | null;
  categories: string[];
  languages: string[];
  platforms: AdminSocialPlatform[];
  dosRules?: string[];
  dontsRules?: string[];
  requiresBioLink?: boolean;
  bioLinkUrl?: string | null;
  references?: Array<{ id: string; label: string; url: string; position: number }>;
  depositRefCode: string;
  publicReportToken: string;
  rightsConfirmedAt: string | null;
  endsAt: string;
  isFeatured: boolean;
  createdAt: string;
  brand: { id: string; name: string; owner: AdminPerson | null };
  submitter: AdminPerson | null;
  submissionCount: number;
  depositVerified: boolean;
  fundingSource?: "BRAND_CREDIT" | "BANK_DEPOSIT" | null;
  transferProof?: AdminTransferProof | null;
  walletTopUp?: AdminWalletTopUpAudit | null;
};

const PLATFORM_LABELS: Record<AdminSocialPlatform, string> = {
  TIKTOK: "TikTok",
  INSTAGRAM: "Instagram",
  YOUTUBE: "YouTube",
};

const TYPE_LABELS: Record<AdminCampaignType, string> = {
  CLIPPING: "Clipping",
  MUSIC: "Music",
  LOGO: "Logo",
  UGC: "UGC",
};

const selectClass =
  "mt-1 h-9 w-full rounded-lg border border-surface-border bg-base px-3 text-sm text-copy-primary outline-none focus-visible:ring-2 focus-visible:ring-brand";

function toLocalDatetimeValue(isoDate: string) {
  const date = new Date(isoDate);
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return adjusted.toISOString().slice(0, 16);
}

function formatPerson(person: AdminPerson | null) {
  if (!person) return "Not recorded";
  if (person.email) return person.email;
  if (person.telegramUsername) return `@${person.telegramUsername}`;
  return "Telegram account";
}

function formatPayoutSummary(campaign: AdminCampaignDetail) {
  const parts: string[] = [];
  if (campaign.flatFeeSantim > 0) parts.push(`${formatEtb(campaign.flatFeeSantim)} / post`);
  if (campaign.cpmSantim && campaign.cpmSantim > 0) parts.push(`${formatEtb(campaign.cpmSantim)} / 1K views`);
  return parts.length > 0 ? parts.join(" + ") : formatEtb(0);
}

function formatVerificationMethod(method: string | null | undefined) {
  if (!method) return null;
  const match = VERIFICATION_METHODS.find((item) => item.value === method);
  return match ? match.label : method.replaceAll("_", " ");
}

function getStageSummary(campaign: AdminCampaignDetail) {
  if (campaign.status === "LIVE") {
    return { label: "Live", tone: "bg-state-success text-white border-transparent" };
  }
  if (campaign.status === "SETTLING") {
    return { label: "Settling", tone: "bg-state-warning text-white border-transparent" };
  }
  if (campaign.status === "CLOSED") {
    return { label: "Closed", tone: "bg-black/65 text-white border-white/15" };
  }
  if (campaign.reviewStatus === "REJECTED") {
    return { label: "Rejected", tone: "bg-state-error text-white border-transparent" };
  }
  if (campaign.reviewStatus === "CHANGES_REQUESTED") {
    return { label: "Changes requested", tone: "bg-state-warning text-white border-transparent" };
  }
  if (campaign.reviewStatus === "SUBMITTED") {
    return { label: "Needs review", tone: "bg-state-warning text-white border-transparent" };
  }
  if (!campaign.depositVerified) {
    return { label: "Awaiting funding", tone: "bg-black/65 text-white border-white/15" };
  }
  return { label: "Ready to publish", tone: "bg-brand text-on-brand border-transparent" };
}

function FieldLabel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-xs font-semibold text-copy-secondary">
      {label}
      {children}
    </label>
  );
}

export function CampaignDetailWorkspace({
  campaign,
  trustedManualTransferEnabled,
  isStandalonePage,
  busy,
  rightsConfirmed,
  onRightsConfirmedChange,
  reviewExplanation,
  onReviewExplanationChange,
  onReview,
  depositReference,
  onDepositReferenceChange,
  depositAmountEtb,
  onDepositAmountEtbChange,
  depositMatched,
  onDepositMatchedChange,
  verificationMethod,
  onVerificationMethodChange,
  proofReviewNote,
  onProofReviewNoteChange,
  onVerifyDeposit,
  onReviewTransferProof,
  onPublish,
  onCloseCampaign,
  onSaveLiveSettings,
  onOpenEdit,
  onClosePanel,
  onCopyReport,
}: {
  campaign: AdminCampaignDetail;
  trustedManualTransferEnabled: boolean;
  isStandalonePage: boolean;
  busy: boolean;
  rightsConfirmed: boolean;
  onRightsConfirmedChange: (value: boolean) => void;
  reviewExplanation: string;
  onReviewExplanationChange: (value: string) => void;
  onReview: (status: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED") => Promise<void>;
  depositReference: string;
  onDepositReferenceChange: (value: string) => void;
  depositAmountEtb: string;
  onDepositAmountEtbChange: (value: string) => void;
  depositMatched: boolean;
  onDepositMatchedChange: (value: boolean) => void;
  verificationMethod: string;
  onVerificationMethodChange: (value: string) => void;
  proofReviewNote: string;
  onProofReviewNoteChange: (value: string) => void;
  onVerifyDeposit: () => Promise<void>;
  onReviewTransferProof: (action: "NEEDS_CLARIFICATION" | "REJECTED") => Promise<void>;
  onPublish: () => Promise<void>;
  onCloseCampaign: () => Promise<void>;
  onSaveLiveSettings: (input: { endsAt: string; isFeatured: boolean }) => Promise<void>;
  onOpenEdit: () => void;
  onClosePanel?: () => void;
  onCopyReport: (token: string) => Promise<void>;
}) {
  const [copiedTx, setCopiedTx] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [draftEndsAt, setDraftEndsAt] = useState<string | null>(null);
  const [draftFeatured, setDraftFeatured] = useState<boolean | null>(null);

  const initialEndsAtLocal = toLocalDatetimeValue(campaign.endsAt);
  const currentEndsAt = draftEndsAt ?? initialEndsAtLocal;
  const currentFeatured = draftFeatured ?? campaign.isFeatured;
  const liveSettingsDirty =
    currentEndsAt !== initialEndsAtLocal || currentFeatured !== campaign.isFeatured;

  const coverUrl =
    campaign.coverImageUrl &&
    (isSafeHttpUrl(campaign.coverImageUrl) || campaign.coverImageUrl.startsWith("/"))
      ? campaign.coverImageUrl
      : null;

  const stage = getStageSummary(campaign);
  const endsAtDate = new Date(campaign.endsAt);
  const isEndedStatus = campaign.status === "CLOSED" || campaign.status === "SETTLING";
  const formattedEndDate = endsAtDate.toLocaleString("en-ET", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const hasValidDraftEndsAt =
    Boolean(currentEndsAt) && !Number.isNaN(new Date(currentEndsAt).getTime());

  const remainingSantim = Math.max(0, campaign.budgetSantim - campaign.spentSantim);
  const spentPercent =
    campaign.budgetSantim > 0
      ? Math.min(100, Math.round((campaign.spentSantim / campaign.budgetSantim) * 100))
      : 0;

  const reviewApproved = campaign.reviewStatus === "APPROVED";
  const reviewRejected = campaign.reviewStatus === "REJECTED";
  const reviewNeedsAction = campaign.status === "DRAFT" && campaign.reviewStatus === "SUBMITTED";
  const depositNeedsAction = campaign.status === "DRAFT" && !campaign.depositVerified;
  const canApproveAndLaunchInOneStep = Boolean(
    trustedManualTransferEnabled && reviewNeedsAction && campaign.depositVerified,
  );
  const readyToPublish =
    campaign.status === "DRAFT" &&
    reviewApproved &&
    Boolean(campaign.rightsConfirmedAt) &&
    campaign.depositVerified;

  const dosRules = campaign.dosRules ?? [];
  const dontsRules = campaign.dontsRules ?? [];
  const references = campaign.references ?? [];
  const activeProof = campaign.transferProof;
  const walletTopUp = campaign.walletTopUp;
  const hasAnyResources = Boolean(
    campaign.assetsUrl || campaign.exampleVideoUrl || coverUrl || references.length > 0,
  );

  async function copyTransactionId(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTx(true);
      window.setTimeout(() => setCopiedTx(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="space-y-6">
      {/* Top navigation & quick utilities */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/campaigns"
          className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-copy-secondary transition-colors hover:text-brand"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to campaigns
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild type="button" variant="outline" size="sm">
            <Link
              href={`/report/${campaign.publicReportToken}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
              View report
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void onCopyReport(campaign.publicReportToken)}
          >
            <Clipboard className="size-3.5" aria-hidden="true" />
            Copy report link
          </Button>
          {campaign.status === "DRAFT" && campaign.reviewStatus !== "REJECTED" && (
            <Button type="button" variant="outline" size="sm" onClick={onOpenEdit}>
              <Pencil className="size-3.5" aria-hidden="true" />
              Edit draft
            </Button>
          )}
          {!isStandalonePage && onClosePanel && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close campaign panel"
              title="Close"
              onClick={onClosePanel}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {/* Campaign Hero Banner */}
      <header className="relative flex min-h-[235px] w-full flex-col justify-between gap-6 overflow-hidden rounded-2xl border border-surface-border bg-midnight sm:min-h-[260px]">
        {coverUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={coverUrl}
            alt={campaign.title}
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#1A3321] via-[#1B212A] to-[#101318]">
            <div
              className="absolute -right-16 -top-16 size-64 rounded-full bg-brand/25 blur-3xl"
              aria-hidden="true"
            />
            <div className="absolute bottom-5 right-6 hidden items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/75 backdrop-blur-md sm:inline-flex">
              <ImageIcon className="size-3.5" aria-hidden="true" />
              No cover banner uploaded
            </div>
          </div>
        )}

        <div
          className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/25"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={cn("rounded-lg px-2.5 py-1 text-xs font-semibold", stage.tone)}>
              {stage.label}
            </Badge>
            <span className="rounded-lg bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              {TYPE_LABELS[campaign.type]}
            </span>
            <span className="rounded-lg bg-black/60 px-2.5 py-1 text-xs font-medium text-white/90 backdrop-blur-sm">
              {campaign.moderationMode === "AUTO" ? "Auto-approve clips" : "Manual clip review"}
            </span>
            {campaign.isFeatured && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-brand/90 px-2.5 py-1 text-xs font-semibold text-on-brand backdrop-blur-sm">
                <Sparkles className="size-3" aria-hidden="true" />
                Featured
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/70 px-2.5 py-1 text-xs font-medium tabular-nums text-white backdrop-blur-sm">
            <Clock3 className="size-3.5 text-white/80" aria-hidden="true" />
            {isEndedStatus ? `Ended ${formattedEndDate}` : `Ends ${formattedEndDate}`}
          </span>
        </div>

        <div className="relative z-10 p-5 pt-2 sm:p-7 sm:pt-4">
          <p className="text-xs font-medium text-white/90 sm:text-sm">
            {campaign.brand.name}
            <span className="mx-2 text-white/45" aria-hidden="true">
              /
            </span>
            <span className="text-white/80">Submitted by {formatPerson(campaign.submitter)}</span>
          </p>
          <h1 className="mt-1.5 max-w-3xl break-words text-2xl font-bold tracking-tight text-white drop-shadow-sm sm:text-3xl">
            {campaign.title}
          </h1>
        </div>
      </header>

      {/* Calm 3-gate lifecycle rail */}
      <section
        aria-label="Campaign progress"
        className="grid gap-2 rounded-2xl border border-surface-border bg-surface p-3 sm:grid-cols-3 sm:gap-3"
      >
        <div
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5",
            reviewNeedsAction ? "bg-brand-dim/35" : "bg-transparent",
          )}
        >
          <span
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
              reviewApproved
                ? "bg-state-success text-white"
                : reviewRejected
                  ? "bg-state-error text-white"
                  : reviewNeedsAction
                    ? "bg-brand text-on-brand"
                    : "bg-subtle text-copy-secondary",
            )}
          >
            {reviewApproved ? <Check className="size-3.5" aria-hidden="true" /> : "1"}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-copy-primary">Content review</p>
            <p className="truncate text-xs text-copy-muted">
              {reviewApproved
                ? campaign.reviewedAt
                  ? `Approved ${new Date(campaign.reviewedAt).toLocaleDateString("en-ET")}`
                  : "Approved"
                : reviewRejected
                  ? "Rejected"
                  : campaign.reviewStatus === "CHANGES_REQUESTED"
                    ? "Waiting on brand changes"
                    : "Needs decision"}
            </p>
          </div>
        </div>

        <div
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5",
            depositNeedsAction && !reviewNeedsAction ? "bg-brand-dim/35" : "bg-transparent",
          )}
        >
          <span
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
              campaign.depositVerified
                ? "bg-state-success text-white"
                : depositNeedsAction
                  ? "bg-brand text-on-brand"
                  : "bg-subtle text-copy-secondary",
            )}
          >
            {campaign.depositVerified ? <Check className="size-3.5" aria-hidden="true" /> : "2"}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-copy-primary">Funding</p>
            <p className="truncate text-xs text-copy-muted tabular-nums">
              {campaign.depositVerified
                ? `${formatEtb(campaign.budgetSantim)} verified`
                : activeProof?.status === "NEEDS_CLARIFICATION"
                  ? "Clarification requested"
                  : "Pending verification"}
            </p>
          </div>
        </div>

        <div
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5",
            readyToPublish ? "bg-brand-dim/35" : "bg-transparent",
          )}
        >
          <span
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
              campaign.status === "LIVE"
                ? "bg-state-success text-white"
                : readyToPublish
                  ? "bg-brand text-on-brand"
                  : "bg-subtle text-copy-secondary",
            )}
          >
            {campaign.status === "LIVE" ? <Check className="size-3.5" aria-hidden="true" /> : "3"}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-copy-primary">Campaign status</p>
            <p className="truncate text-xs text-copy-muted tabular-nums">
              {campaign.status === "LIVE"
                ? `Live · ${campaign.submissionCount} ${campaign.submissionCount === 1 ? "submission" : "submissions"}`
                : campaign.status === "SETTLING"
                  ? "Settling payouts"
                  : campaign.status === "CLOSED"
                    ? campaign.closeReason === "ADMIN"
                      ? "Closed early by admin"
                      : "Ended on schedule"
                    : readyToPublish
                      ? "Ready to publish"
                      : "Waiting on earlier steps"}
            </p>
          </div>
        </div>
      </section>

      {campaign.reviewNote && (
        <div
          className={cn(
            "rounded-2xl border px-4 py-3.5",
            reviewRejected
              ? "border-state-error/40 bg-state-error/10"
              : campaign.reviewStatus === "CHANGES_REQUESTED"
                ? "border-state-warning/40 bg-state-warning/10"
                : "border-brand/30 bg-brand-dim",
          )}
        >
          <div className="flex items-start gap-3">
            {reviewRejected || campaign.reviewStatus === "CHANGES_REQUESTED" ? (
              <AlertTriangle
                className={cn(
                  "mt-0.5 size-5 shrink-0",
                  reviewRejected ? "text-state-error" : "text-state-warning",
                )}
                aria-hidden="true"
              />
            ) : (
              <BellRing className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-copy-secondary">Note sent to brand</p>
              <p className="mt-1 text-sm font-medium leading-6 text-copy-primary">
                {campaign.reviewNote}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main two-column workspace */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
        {/* Left: Creator brief, rules & targeting */}
        <div className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-copy-primary">What creators see</h2>
              <p className="mt-2.5 max-w-[68ch] whitespace-pre-wrap text-[15px] leading-7 text-copy-secondary">
                {campaign.brief}
              </p>
            </div>

            {(dosRules.length > 0 || dontsRules.length > 0) && (
              <div className="grid gap-4 border-t border-border-subtle pt-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-state-success">Do</h3>
                  {dosRules.length > 0 ? (
                    <ul className="mt-2 space-y-1.5 text-sm text-copy-secondary">
                      {dosRules.map((rule, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-state-success" aria-hidden="true" />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-copy-muted">None specified</p>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-state-error">Don&apos;t</h3>
                  {dontsRules.length > 0 ? (
                    <ul className="mt-2 space-y-1.5 text-sm text-copy-secondary">
                      {dontsRules.map((rule, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <X className="mt-0.5 size-4 shrink-0 text-state-error" aria-hidden="true" />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-copy-muted">None specified</p>
                  )}
                </div>
              </div>
            )}

            {campaign.requiresBioLink && campaign.bioLinkUrl && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-base px-4 py-3 text-sm">
                <div className="flex items-center gap-2 text-copy-secondary">
                  <Link2 className="size-4 text-brand" aria-hidden="true" />
                  <span className="font-medium text-copy-primary">Required bio link</span>
                </div>
                <a
                  href={campaign.bioLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                >
                  {campaign.bioLinkUrl}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6 space-y-5">
            <h2 className="text-base font-bold text-copy-primary">Targeting & assets</h2>

            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-copy-muted">Platforms</dt>
                <dd className="mt-1 font-medium text-copy-primary">
                  {campaign.platforms.length > 0
                    ? campaign.platforms.map((platform) => PLATFORM_LABELS[platform]).join(", ")
                    : "All platforms (TikTok, Instagram, YouTube)"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-copy-muted">Daily submission limit</dt>
                <dd className="mt-1 font-medium text-copy-primary tabular-nums">
                  {campaign.maxSubsPerDay ? `${campaign.maxSubsPerDay} per day` : "No daily limit"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-copy-muted">Categories</dt>
                <dd className="mt-1 font-medium text-copy-primary">
                  {campaign.categories.length > 0 ? campaign.categories.join(", ") : "Any category"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-copy-muted">Languages</dt>
                <dd className="mt-1 font-medium text-copy-primary">
                  {campaign.languages.length > 0 ? campaign.languages.join(", ") : "Any language"}
                </dd>
              </div>
            </dl>

            <div className="border-t border-border-subtle pt-4">
              <p className="text-xs font-medium text-copy-muted">Attached media & links</p>
              {hasAnyResources ? (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {campaign.assetsUrl && isSafeHttpUrl(campaign.assetsUrl) && (
                    <a
                      href={campaign.assetsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-base px-3 py-1.5 text-xs font-semibold text-copy-primary transition-colors hover:border-brand hover:text-brand"
                    >
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                      Brand assets
                    </a>
                  )}
                  {campaign.exampleVideoUrl && isSafeHttpUrl(campaign.exampleVideoUrl) && (
                    <a
                      href={campaign.exampleVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-base px-3 py-1.5 text-xs font-semibold text-copy-primary transition-colors hover:border-brand hover:text-brand"
                    >
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                      Example video
                    </a>
                  )}
                  {coverUrl && (
                    <a
                      href={coverUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-base px-3 py-1.5 text-xs font-semibold text-copy-primary transition-colors hover:border-brand hover:text-brand"
                    >
                      <ImageIcon className="size-3.5" aria-hidden="true" />
                      Full cover banner
                    </a>
                  )}
                  {references.map((ref) =>
                    isSafeHttpUrl(ref.url) ? (
                      <a
                        key={ref.id}
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-base px-3 py-1.5 text-xs font-semibold text-copy-primary transition-colors hover:border-brand hover:text-brand"
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        {ref.label || "Reference link"}
                      </a>
                    ) : null,
                  )}
                </div>
              ) : (
                <p className="mt-1.5 text-sm text-copy-muted">
                  No brand assets or reference links attached.
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Right: Primary action & payout rail */}
        <aside className="min-w-0 space-y-5">
          {/* Contextual Action Card */}
          {campaign.status === "LIVE" && (
            <section className="rounded-2xl border border-surface-border bg-surface p-5 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-copy-primary">Live controls</h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-state-success/10 px-2.5 py-0.5 text-xs font-semibold text-state-success tabular-nums">
                  {campaign.submissionCount}{" "}
                  {campaign.submissionCount === 1 ? "submission" : "submissions"}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-copy-muted">Budget used</span>
                  <span className="font-semibold tabular-nums text-copy-primary">
                    {formatEtb(campaign.spentSantim)} / {formatEtb(campaign.budgetSantim)}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Campaign budget spent"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={spentPercent}
                  className="h-2 overflow-hidden rounded-full bg-subtle"
                >
                  <div
                    className="h-full rounded-full bg-brand transition-all"
                    style={{ width: `${spentPercent}%` }}
                  />
                </div>
                <p className="text-xs text-copy-muted tabular-nums">
                  {formatEtb(remainingSantim)} remaining ({100 - spentPercent}%)
                </p>
              </div>

              {/* Inline schedule & visibility settings for zero-friction updates */}
              <div className="space-y-3 border-t border-border-subtle pt-4">
                <FieldLabel label="End date">
                  <Input
                    className="mt-1"
                    type="datetime-local"
                    value={currentEndsAt}
                    onChange={(event) => setDraftEndsAt(event.target.value)}
                  />
                </FieldLabel>

                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-copy-secondary">
                  <input
                    className="size-4 accent-brand"
                    type="checkbox"
                    checked={currentFeatured}
                    onChange={(event) => setDraftFeatured(event.target.checked)}
                  />
                  Feature on Discover page
                </label>

                {liveSettingsDirty && (
                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    disabled={busy || !hasValidDraftEndsAt}
                    onClick={async () => {
                      if (!hasValidDraftEndsAt) return;
                      await onSaveLiveSettings({
                        endsAt: new Date(currentEndsAt).toISOString(),
                        isFeatured: currentFeatured,
                      });
                      setDraftEndsAt(null);
                      setDraftFeatured(null);
                    }}
                  >
                    {busy ? (
                      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="size-4" aria-hidden="true" />
                    )}
                    Save schedule changes
                  </Button>
                )}
              </div>

              <div className="border-t border-border-subtle pt-4">
                {!confirmingClose ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full text-state-error hover:border-state-error/50 hover:bg-state-error/5 hover:text-state-error"
                    disabled={busy}
                    onClick={() => setConfirmingClose(true)}
                  >
                    Close &amp; settle early
                  </Button>
                ) : (
                  <div className="space-y-2.5 rounded-xl border border-state-error/30 bg-state-error/5 p-3">
                    <p className="text-xs leading-5 text-copy-primary">
                      Closing stops new creator submissions immediately and queues final payout settlement.
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="flex-1"
                        disabled={busy}
                        onClick={async () => {
                          await onCloseCampaign();
                          setConfirmingClose(false);
                        }}
                      >
                        {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
                        Confirm close
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => setConfirmingClose(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {reviewNeedsAction && (
            <section className="rounded-2xl border border-brand/40 bg-surface p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-copy-primary">
                  {canApproveAndLaunchInOneStep ? "Review & launch" : "Review campaign"}
                </h2>
                <p className="mt-1 text-xs text-copy-muted">
                  {canApproveAndLaunchInOneStep
                    ? "Funding is verified. Approving launches this campaign to creators immediately."
                    : "Your note is visible to the brand on every decision."}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onReviewExplanationChange("Brief, assets, and payout rules look good.")
                    }
                    className="rounded-lg border border-surface-border bg-base px-2.5 py-1 text-xs font-medium text-copy-secondary transition-colors hover:border-brand hover:text-brand"
                  >
                    Looks good
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onReviewExplanationChange(
                        "Please clarify the brief deliverables and attach working assets.",
                      )
                    }
                    className="rounded-lg border border-surface-border bg-base px-2.5 py-1 text-xs font-medium text-copy-secondary transition-colors hover:border-brand hover:text-brand"
                  >
                    Needs clearer brief
                  </button>
                </div>

                <FieldLabel label="Note for the brand">
                  <Textarea
                    className="mt-1"
                    rows={3}
                    maxLength={1000}
                    value={reviewExplanation}
                    onChange={(event) => onReviewExplanationChange(event.target.value)}
                    placeholder="Write a clear explanation for the brand..."
                    required
                  />
                </FieldLabel>
              </div>

              <label className="flex cursor-pointer items-start gap-2 text-xs text-copy-secondary">
                <input
                  className="mt-0.5 size-4 accent-brand"
                  type="checkbox"
                  checked={rightsConfirmed}
                  onChange={(event) => onRightsConfirmedChange(event.target.checked)}
                />
                Content rights and ownership have been verified.
              </label>

              <div className="space-y-2">
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => void onReview("APPROVED")}
                  disabled={busy || !reviewExplanation.trim()}
                >
                  {busy ? (
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="size-4" aria-hidden="true" />
                  )}
                  {canApproveAndLaunchInOneStep ? "Approve & launch" : "Approve"}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void onReview("CHANGES_REQUESTED")}
                    disabled={busy || !reviewExplanation.trim()}
                  >
                    Request changes
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => void onReview("REJECTED")}
                    disabled={busy || !reviewExplanation.trim()}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            </section>
          )}

          {depositNeedsAction && (
            <section className="rounded-2xl border border-brand/40 bg-surface p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-copy-primary">Verify payment</h2>
                <p className="mt-1 text-xs text-copy-muted">
                  Confirm the bank transfer matches {formatEtb(campaign.budgetSantim)}.
                </p>
              </div>

              {trustedManualTransferEnabled ? (
                activeProof ? (
                  <div className="space-y-3 rounded-xl border border-border-subtle bg-base p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-copy-primary">
                        {formatTransferChannelLabel(activeProof.channel)}
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        {activeProof.status.replaceAll("_", " ")}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-copy-muted">Transaction ID</p>
                        <p className="mt-0.5 font-semibold text-copy-primary tabular-nums">
                          {activeProof.bankTransactionId}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void copyTransactionId(activeProof.bankTransactionId)}
                      >
                        {copiedTx ? <Check className="size-3.5" /> : <Clipboard className="size-3.5" />}
                        {copiedTx ? "Copied" : "Copy"}
                      </Button>
                    </div>

                    {activeProof.senderName && (
                      <div>
                        <p className="text-copy-muted">Sender name</p>
                        <p className="mt-0.5 font-semibold text-copy-primary">
                          {activeProof.senderName}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {activeProof.bankReceiptLookupUrl && (
                        <Button asChild type="button" variant="outline" size="sm">
                          <a
                            href={activeProof.bankReceiptLookupUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                            Verify on bank portal
                          </a>
                        </Button>
                      )}
                      {isSafeHttpUrl(activeProof.receiptUrl) && (
                        <Button asChild type="button" variant="outline" size="sm">
                          <a
                            href={activeProof.receiptUrl!}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                            Open receipt
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="rounded-xl border border-border-subtle bg-base p-3 text-xs text-copy-muted">
                    No bank transfer proof submitted by the brand yet.
                  </p>
                )
              ) : (
                <FieldLabel label="Campaign deposit reference">
                  <Input
                    className="mt-1"
                    value={depositReference || campaign.depositRefCode}
                    onChange={(event) => onDepositReferenceChange(event.target.value)}
                  />
                </FieldLabel>
              )}

              <FieldLabel label="Confirmed bank amount (ETB)">
                <Input
                  className="mt-1"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={depositAmountEtb || formatEtbInput(campaign.budgetSantim)}
                  onChange={(event) => onDepositAmountEtbChange(event.target.value)}
                />
              </FieldLabel>

              {trustedManualTransferEnabled && (
                <FieldLabel label="Verification method">
                  <select
                    className={selectClass}
                    value={verificationMethod}
                    onChange={(event) => onVerificationMethodChange(event.target.value)}
                  >
                    {VERIFICATION_METHODS.map((method) => (
                      <option key={method.value} value={method.value}>
                        {method.label}
                      </option>
                    ))}
                  </select>
                </FieldLabel>
              )}

              <label className="flex cursor-pointer items-start gap-2 text-xs text-copy-secondary">
                <input
                  className="mt-0.5 size-4 accent-brand"
                  type="checkbox"
                  checked={depositMatched}
                  onChange={(event) => onDepositMatchedChange(event.target.checked)}
                />
                Transfer amount and details are confirmed.
              </label>

              <Button
                type="button"
                className="w-full"
                onClick={() => void onVerifyDeposit()}
                disabled={busy || !depositMatched}
              >
                {busy ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <WalletCards className="size-4" aria-hidden="true" />
                )}
                {reviewApproved ? "Verify payment & publish" : "Verify payment"}
              </Button>

              {trustedManualTransferEnabled &&
                activeProof &&
                activeProof.status !== "VERIFIED" && (
                  <details className="border-t border-border-subtle pt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-copy-secondary hover:text-copy-primary">
                      Issue with this transfer proof?
                    </summary>
                    <div className="mt-3 space-y-2.5">
                      <FieldLabel label="Reason for brand">
                        <Input
                          className="mt-1"
                          placeholder="e.g. Receipt unclear or amount short by 500 ETB"
                          value={proofReviewNote}
                          onChange={(event) => onProofReviewNoteChange(event.target.value)}
                        />
                      </FieldLabel>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void onReviewTransferProof("NEEDS_CLARIFICATION")}
                        >
                          Request clarification
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={busy}
                          onClick={() => void onReviewTransferProof("REJECTED")}
                        >
                          Reject proof
                        </Button>
                      </div>
                    </div>
                  </details>
                )}
            </section>
          )}

          {readyToPublish && (
            <section className="rounded-2xl border border-brand/40 bg-surface p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-copy-primary">Ready to publish</h2>
                <p className="mt-1 text-xs text-copy-muted">
                  Content is approved, rights are confirmed, and {formatEtb(campaign.budgetSantim)} is funded.
                </p>
              </div>
              <Button
                type="button"
                className="w-full"
                onClick={() => void onPublish()}
                disabled={busy}
              >
                {busy ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                Publish &amp; notify creators
              </Button>
            </section>
          )}

          {campaign.status === "DRAFT" &&
            (campaign.reviewStatus === "CHANGES_REQUESTED" || reviewRejected) && (
              <section className="rounded-2xl border border-surface-border bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-copy-primary">
                  {reviewRejected ? "Campaign rejected" : "Waiting on brand"}
                </h2>
                <p className="text-xs leading-5 text-copy-secondary">
                  {reviewRejected
                    ? "This draft was rejected and cannot be published."
                    : "Changes were requested from the brand. You can also update the draft directly."}
                </p>
                {campaign.reviewStatus === "CHANGES_REQUESTED" && (
                  <Button type="button" variant="outline" size="sm" onClick={onOpenEdit}>
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Edit draft
                  </Button>
                )}
              </section>
            )}

          {(campaign.status === "SETTLING" || campaign.status === "CLOSED") && (
            <section className="rounded-2xl border border-surface-border bg-surface p-5 space-y-3">
              <h2 className="text-base font-bold text-copy-primary">
                {campaign.status === "SETTLING" ? "Settlement in progress" : "Campaign closed"}
              </h2>
              <p className="text-xs leading-5 text-copy-secondary">
                {campaign.closeReason === "ADMIN"
                  ? "Closed early by an administrator."
                  : campaign.closeReason === "SCHEDULED"
                    ? "Ended on its scheduled end date."
                    : "Final settlement state recorded."}
              </p>
              <dl className="grid grid-cols-2 gap-3 rounded-xl bg-base p-3 text-xs">
                <div>
                  <dt className="text-copy-muted">Total spent</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-copy-primary">
                    {formatEtb(campaign.spentSantim)}
                  </dd>
                </div>
                <div>
                  <dt className="text-copy-muted">Submissions</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-copy-primary">
                    {campaign.submissionCount}
                  </dd>
                </div>
              </dl>
            </section>
          )}

          {/* Payout & Funding Audit Card */}
          <section className="rounded-2xl border border-surface-border bg-surface p-5 space-y-4">
            <h2 className="text-base font-bold text-copy-primary">Payout &amp; funding</h2>

            <dl className="divide-y divide-border-subtle text-sm">
              <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                <dt className="text-copy-muted">Total budget</dt>
                <dd className="font-bold tabular-nums text-copy-primary">
                  {formatEtb(campaign.budgetSantim)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-copy-muted">Payout rate</dt>
                <dd className="text-right font-semibold tabular-nums text-copy-primary">
                  {formatPayoutSummary(campaign)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-copy-muted">Minimum views</dt>
                <dd className="font-semibold tabular-nums text-copy-primary">
                  {campaign.minViews.toLocaleString("en-ET")}
                </dd>
              </div>
              {(campaign.capPerPostSantim || campaign.capPerCreatorSantim) && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-copy-muted">Payout caps</dt>
                  <dd className="text-right text-xs font-semibold tabular-nums text-copy-primary">
                    {campaign.capPerPostSantim
                      ? `${formatEtb(campaign.capPerPostSantim)} / post`
                      : "No post cap"}
                    {" · "}
                    {campaign.capPerCreatorSantim
                      ? `${formatEtb(campaign.capPerCreatorSantim)} / creator`
                      : "No creator cap"}
                  </dd>
                </div>
              )}
              {typeof campaign.platformFeePercent === "number" && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-copy-muted">Platform fee</dt>
                  <dd className="font-semibold tabular-nums text-copy-primary">
                    {campaign.platformFeePercent}%
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                <dt className="text-copy-muted">Content rights</dt>
                <dd className="inline-flex items-center gap-1 font-semibold text-copy-primary">
                  {campaign.rightsConfirmedAt ? (
                    <>
                      <CheckCircle2 className="size-3.5 text-state-success" aria-hidden="true" />
                      Confirmed
                    </>
                  ) : (
                    "Pending"
                  )}
                </dd>
              </div>
            </dl>

            {/* Funding audit trail */}
            {campaign.depositVerified && (
              <div className="space-y-2 rounded-xl border border-border-subtle bg-base p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-copy-primary">
                    {campaign.fundingSource === "BRAND_CREDIT"
                      ? "Funded via Brand Credit"
                      : "Bank deposit verified"}
                  </span>
                  <CheckCircle2 className="size-4 text-state-success" aria-hidden="true" />
                </div>

                {walletTopUp && (
                  <div className="space-y-1 text-copy-secondary">
                    <p>
                      {walletTopUp.channel
                        ? formatTransferChannelLabel(walletTopUp.channel)
                        : "Bank transfer"}
                      {walletTopUp.bankTransactionId ? ` · ${walletTopUp.bankTransactionId}` : ""}
                    </p>
                    {formatVerificationMethod(walletTopUp.verificationMethod) && (
                      <p className="text-copy-muted">
                        Verified via {formatVerificationMethod(walletTopUp.verificationMethod)}
                        {walletTopUp.reviewedByEmail ? ` (${walletTopUp.reviewedByEmail})` : ""}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-3 pt-1">
                      {walletTopUp.bankReceiptLookupUrl && (
                        <a
                          href={walletTopUp.bankReceiptLookupUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline dark:text-brand-soft"
                        >
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                          Bank portal
                        </a>
                      )}
                      {isSafeHttpUrl(walletTopUp.receiptUrl) && (
                        <a
                          href={walletTopUp.receiptUrl!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline dark:text-brand-soft"
                        >
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                          View receipt
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {!walletTopUp && activeProof && (
                  <div className="space-y-1 text-copy-secondary">
                    <p>
                      {formatTransferChannelLabel(activeProof.channel)} ·{" "}
                      {activeProof.bankTransactionId}
                    </p>
                    {formatVerificationMethod(activeProof.verificationMethod) && (
                      <p className="text-copy-muted">
                        Verified via {formatVerificationMethod(activeProof.verificationMethod)}
                      </p>
                    )}
                    {isSafeHttpUrl(activeProof.receiptUrl) && (
                      <a
                        href={activeProof.receiptUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 pt-1 font-semibold text-brand hover:underline dark:text-brand-soft"
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        View receipt
                      </a>
                    )}
                  </div>
                )}

                {!walletTopUp && !activeProof && !trustedManualTransferEnabled && (
                  <p className="text-copy-muted">Reference {campaign.depositRefCode}</p>
                )}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
