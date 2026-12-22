// Public campaign detail page modeled after a creator-first campaign workspace layout.
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleHelp,
  Download,
  ExternalLink,
  Heart,
  Link2,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";
import type { SocialPlatform } from "@prisma/client";
import { CampaignCountdown } from "@/components/campaigns/campaign-countdown";
import { ClipSubmissionDialog } from "@/components/campaigns/clip-submission-dialog";
import { CopyBioLinkButton } from "@/components/campaigns/copy-bio-link-button";
import { ReferralCapture } from "@/components/campaigns/referral-capture";
import { ShareCampaignButton } from "@/components/campaigns/share-campaign-button";
import { Loading } from "@/components/ui/loading";
import { getSession } from "@/lib/auth/server";
import { getPublicCampaignDetails, isTransientDatabaseConnectionError } from "@/lib/campaigns/public";
import { safeHttpsUrl } from "@/lib/campaigns/references";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";

function safeAssetUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function examplePayout(campaign: NonNullable<Awaited<ReturnType<typeof getPublicCampaignDetails>>>) {
  let amount = campaign.flatFeeSantim + (campaign.cpmSantim ?? 0) * 10;
  if (campaign.capPerPostSantim !== null) amount = Math.min(amount, campaign.capPerPostSantim);
  return amount;
}

function formatRateLabel(campaign: NonNullable<Awaited<ReturnType<typeof getPublicCampaignDetails>>>) {
  const hasCpm = Boolean(campaign.cpmSantim && campaign.cpmSantim > 0);
  const hasFlat = campaign.flatFeeSantim > 0;
  if (hasFlat && hasCpm) {
    return `${formatEtb(campaign.flatFeeSantim)} + ${formatEtb(campaign.cpmSantim!)} / 1K`;
  }
  if (hasCpm) {
    return `${formatEtb(campaign.cpmSantim!)} / 1K views`;
  }
  if (hasFlat) {
    return `${formatEtb(campaign.flatFeeSantim)} / post`;
  }
  return "Not set";
}

function PlatformBadge({ platform }: { platform: SocialPlatform }) {
  if (platform === "TIKTOK") {
    return (
      <span
        title="TikTok"
        aria-label="TikTok"
        className="inline-flex size-7 items-center justify-center rounded-lg bg-neutral-950 text-white ring-1 ring-white/15"
      >
        <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.75a4.85 4.85 0 0 1-1.01-.06Z" />
        </svg>
      </span>
    );
  }
  if (platform === "INSTAGRAM") {
    return (
      <span
        title="Instagram"
        aria-label="Instagram"
        className="inline-flex size-7 items-center justify-center rounded-lg bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white"
      >
        <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <rect width="18" height="18" x="3" y="3" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
        </svg>
      </span>
    );
  }
  return (
    <span
      title="YouTube"
      aria-label="YouTube"
      className="inline-flex size-7 items-center justify-center rounded-lg bg-red-600 text-white"
    >
      <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
        <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.94C17.93 4.8 12 4.8 12 4.8s-5.93 0-7.64.45a2.75 2.75 0 0 0-1.94 1.94A28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.94c1.71.45 7.64.45 7.64.45s5.93 0 7.64-.45a2.75 2.75 0 0 0 1.94-1.94A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.42-4.81ZM10 15.2V8.8l5.5 3.2-5.5 3.2Z" />
      </svg>
    </span>
  );
}

export default function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Loading variant="page" label="Loading campaign…" />}>
      <CampaignDetailContent params={params} />
    </Suspense>
  );
}

async function CampaignDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, session] = await Promise.all([params, getSession()]);
  const creatorId = session?.role === "CREATOR" ? session.userId : undefined;
  const isCreator = Boolean(creatorId);
  let campaign: Awaited<ReturnType<typeof getPublicCampaignDetails>> | null;
  try {
    campaign = await getPublicCampaignDetails(id, creatorId);
  } catch (error) {
    if (!isTransientDatabaseConnectionError(error)) throw error;
    return (
      <section role="status" className="mx-auto max-w-xl border-y border-warning/40 bg-warning/10 px-5 py-12 text-center">
        <h1 className="text-xl font-bold text-copy-primary">Campaign details are temporarily unavailable</h1>
        <p className="mt-2 text-sm leading-6 text-copy-secondary">We couldn&apos;t reach the campaign service. Please try again in a moment.</p>
        <a href={`/campaigns/${encodeURIComponent(id)}`} className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-bold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">Try again</a>
      </section>
    );
  }
  if (!campaign) notFound();

  const creator = creatorId
    ? await prisma.user.findUnique({
      where: { id: creatorId },
      select: {
        id: true,
        telegramUsername: true,
        socialAccounts: {
          where: { isActive: true },
          select: { id: true, platform: true, handle: true },
        },
      },
    })
    : null;
  const referralCode = creator ? (creator.telegramUsername ?? creator.id) : null;

  const coverUrl = safeAssetUrl(campaign.coverImageUrl);
  const assetUrl = safeAssetUrl(campaign.assetsUrl);
  const exampleVideoUrl = safeAssetUrl(campaign.exampleVideoUrl);
  const bioLinkUrl = campaign.requiresBioLink ? safeHttpsUrl(campaign.bioLinkUrl) : null;
  const referenceLinks = (campaign.references ?? [])
    .map((ref) => {
      const safeUrl = safeHttpsUrl(ref.url);
      return safeUrl ? { id: ref.id, label: ref.label, url: safeUrl } : null;
    })
    .filter((item): item is { id: string; label: string; url: string } => item !== null);
  const isUnfunded = campaign.fundingMode === "UNFUNDED";
  const urgent = !isUnfunded && campaign.remainingBudgetPercent < 25;
  const isActive =
    campaign.status === "LIVE" &&
    (isUnfunded || campaign.remainingBudgetSantim > 0) &&
    campaign.endsAt > new Date();
  const platforms: SocialPlatform[] = campaign.platforms.length > 0
    ? campaign.platforms
    : ["TIKTOK", "INSTAGRAM", "YOUTUBE"];
  const hasLinkedAccounts = (creator?.socialAccounts.length ?? 0) > 0;
  const formattedEndDate = campaign.endsAt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const brandInitial = campaign.brand.name.trim().charAt(0).toUpperCase() || "E";
  const categoryLabel = campaign.categories[0] ?? campaign.type.toLowerCase();

  return (
    <div className="space-y-6 pb-10">
      <ReferralCapture />

      <Link
        href="/discover"
        className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-copy-secondary transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to Discover
      </Link>

      {/* Hero Banner */}
      <header className="relative overflow-hidden rounded-2xl border border-surface-border bg-midnight aspect-[16/9] min-h-[220px] max-h-[320px] w-full">
        {coverUrl ? (
          <Image
            src={coverUrl}
            alt={campaign.title}
            fill
            unoptimized
            priority
            sizes="(max-width: 1024px) 100vw, 1120px"
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-midnight via-midnight/95 to-brand/30">
            <div className="absolute -right-16 -top-16 size-64 rounded-full bg-brand/20 blur-3xl" aria-hidden="true" />
            <div className="absolute bottom-6 right-6 hidden rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur-md sm:block">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                {isUnfunded ? "Community campaign" : "Creator payout"}
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold text-white">
                {isUnfunded ? "Just for Love" : formatRateLabel(campaign)}
              </p>
            </div>
          </div>
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10"
          aria-hidden="true"
        />

        <div className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-black/55 px-2.5 py-1 text-xs font-bold capitalize text-white backdrop-blur-sm">
              {campaign.type.toLowerCase()}
            </span>
            {isUnfunded ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/85 px-2.5 py-1 text-xs font-bold text-white backdrop-blur-sm">
                <Heart className="lovely-heart-pulse size-3.5 fill-current" aria-hidden="true" />
                Community · Just for Love
              </span>
            ) : urgent ? (
              <span className="rounded-lg bg-warning px-2.5 py-1 text-xs font-bold text-white">
                Less than 25% budget left
              </span>
            ) : null}
          </div>
          <div className="rounded-lg bg-black/65 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            <CampaignCountdown
              endsAt={campaign.endsAt.toISOString()}
              className="font-mono text-xs font-semibold tabular-nums text-white"
            />
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
          <div className="flex items-center gap-2.5">
            {campaign.brand.logoUrl ? (
              <img
                src={campaign.brand.logoUrl}
                alt={`${campaign.brand.name} logo`}
                className="size-6 shrink-0 rounded-md border border-white/20 bg-white object-contain p-0.5"
              />
            ) : (
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-brand text-xs font-bold text-on-brand">
                {brandInitial}
              </span>
            )}
            <p className="text-sm font-semibold text-white/90">
              {campaign.brand.name} <span className="text-white/50">·</span>{" "}
              <span className="capitalize">{categoryLabel}</span>
            </p>
          </div>
          <h1 className="mt-2 max-w-3xl break-words text-2xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
            {campaign.title}
          </h1>
        </div>
      </header>

      {/* Two-Column Content Grid */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        {/* Left Main Column */}
        <div className="min-w-0 space-y-6">
          {/* 2x3 Campaign Stats Grid */}
          <section aria-label="Campaign overview metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {isUnfunded ? (
              <>
                <div className="flex flex-col justify-start rounded-2xl border border-rose-300/60 bg-surface p-4 dark:border-rose-400/35">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Compensation</p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-base font-bold text-rose-600 dark:text-rose-300 sm:text-lg">
                    <Heart className="size-4 shrink-0 fill-current" aria-hidden="true" />
                    Community · Just for Love
                  </p>
                </div>

                <div className="flex flex-col justify-start rounded-2xl border border-surface-border bg-surface p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Perks</p>
                  <p className="mt-2 text-sm font-semibold leading-snug text-copy-primary">
                    {campaign.perksSummary?.trim() ? campaign.perksSummary : "Creator recognition & community love"}
                  </p>
                </div>

                <div className="flex flex-col justify-start rounded-2xl border border-surface-border bg-surface p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Payout</p>
                  <p className="mt-2 text-base font-bold text-copy-primary sm:text-lg">No ETB payout</p>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col justify-start rounded-2xl border border-surface-border bg-surface p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Rate</p>
                  <p className="mt-2 font-mono text-base font-bold tabular-nums text-copy-primary sm:text-lg">
                    {formatRateLabel(campaign)}
                  </p>
                </div>

                <div className="flex flex-col justify-start rounded-2xl border border-surface-border bg-surface p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Budget remaining</p>
                  <div className="mt-2 space-y-2">
                    <p className="font-mono text-base font-bold tabular-nums text-copy-primary sm:text-lg">
                      {formatEtb(campaign.remainingBudgetSantim)}
                    </p>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
                      role="progressbar"
                      aria-label="Remaining campaign budget"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={campaign.remainingBudgetPercent}
                    >
                      <div
                        className={`h-full rounded-full ${urgent ? "bg-warning" : "bg-brand"}`}
                        style={{ width: `${campaign.remainingBudgetPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-start rounded-2xl border border-surface-border bg-surface p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Max per post</p>
                  <p className="mt-2 font-mono text-base font-bold tabular-nums text-copy-primary sm:text-lg">
                    {campaign.capPerPostSantim === null ? "No cap" : formatEtb(campaign.capPerPostSantim)}
                  </p>
                </div>
              </>
            )}

            <div className="flex flex-col justify-start rounded-2xl border border-surface-border bg-surface p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Min views to qualify</p>
              <p className="mt-2 font-mono text-base font-bold tabular-nums text-copy-primary sm:text-lg">
                {campaign.minViews.toLocaleString("en-ET")}
              </p>
            </div>

            <div className="flex flex-col justify-start rounded-2xl border border-surface-border bg-surface p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Platforms</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {platforms.map((platform) => (
                  <PlatformBadge key={platform} platform={platform} />
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-start rounded-2xl border border-surface-border bg-surface p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-copy-muted">Ends</p>
              <p className="mt-2 text-base font-bold text-copy-primary sm:text-lg">{formattedEndDate}</p>
            </div>
          </section>

          {/* About this campaign */}
          <section aria-labelledby="brief-heading" className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6">
            <h2 id="brief-heading" className="text-lg font-bold text-copy-primary">About this campaign</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-copy-secondary">{campaign.brief}</p>
            {exampleVideoUrl ? (
              <a
                href={exampleVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-surface-border bg-base px-3 text-sm font-semibold text-brand transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <ExternalLink className="size-4" aria-hidden="true" />
                Watch example video
              </a>
            ) : null}
            {(campaign.categories.length > 0 || campaign.languages.length > 0) && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-border-subtle pt-4">
                {campaign.categories.map((category) => (
                  <span key={category} className="rounded-lg border border-surface-border bg-subtle/60 px-2.5 py-1 text-xs font-medium text-copy-secondary">
                    {category}
                  </span>
                ))}
                {campaign.languages.map((language) => (
                  <span key={language} className="rounded-lg bg-brand-dim px-2.5 py-1 text-xs font-semibold text-brand">
                    {language}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Requirements */}
          <section aria-labelledby="requirements-heading" className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6 space-y-5">
            <h2 id="requirements-heading" className="text-lg font-bold text-copy-primary">Requirements</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-surface-border bg-subtle/40 p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-copy-primary">
                  <Check className="size-4 text-success" aria-hidden="true" />
                  Do
                </h3>
                {campaign.dosRules.length > 0 ? (
                  <ul className="mt-2.5 space-y-2 text-sm leading-6 text-copy-secondary">
                    {campaign.dosRules.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2.5 text-sm leading-6 text-copy-secondary">
                    Follow the campaign brief and the requirements listed here.
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-surface-border bg-subtle/40 p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-copy-primary">
                  <X className="size-4 text-error" aria-hidden="true" />
                  Don&apos;t
                </h3>
                {campaign.dontsRules.length > 0 ? (
                  <ul className="mt-2.5 space-y-2 text-sm leading-6 text-copy-secondary">
                    {campaign.dontsRules.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-error" aria-hidden="true" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2.5 text-sm leading-6 text-copy-secondary">
                    Use claims or assets that the brief does not approve.
                  </p>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 border-t border-border-subtle pt-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-copy-muted">Cap per creator</dt>
                <dd className="mt-1 font-semibold tabular-nums text-copy-primary">
                  {isUnfunded
                    ? "Unpaid community campaign"
                    : campaign.capPerCreatorSantim === null
                      ? "No cap"
                      : formatEtb(campaign.capPerCreatorSantim)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-copy-muted">Max submissions / day</dt>
                <dd className="mt-1 font-semibold tabular-nums text-copy-primary">
                  {campaign.maxSubsPerDay === null ? "No daily limit" : campaign.maxSubsPerDay.toLocaleString("en-ET")}
                </dd>
              </div>
            </dl>

            {bioLinkUrl ? (
              <div className="rounded-xl border border-brand/30 bg-brand-dim/40 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-copy-primary">
                      <Link2 className="size-4 shrink-0 text-brand" aria-hidden="true" />
                      Link in bio required
                    </h3>
                    <p className="text-xs leading-5 text-copy-secondary">
                      Add this URL to your profile bio so viewers can open it while your clip runs. Checked during manual review.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface px-3 py-2">
                  <span className="min-w-0 flex-1 truncate font-mono text-xs font-semibold text-copy-primary">
                    {bioLinkUrl}
                  </span>
                  <div className="flex items-center gap-2">
                    <CopyBioLinkButton url={bioLinkUrl} />
                    <a
                      href={bioLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-semibold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      Open link
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Reference materials */}
          {referenceLinks.length > 0 && (
            <section aria-labelledby="references-heading" className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6 space-y-3">
              <div className="space-y-1">
                <h2 id="references-heading" className="text-lg font-bold text-copy-primary">
                  Reference materials
                </h2>
                <p className="text-xs text-copy-secondary">
                  Helpful links provided by the brand for this campaign.
                </p>
              </div>
              <ol className="space-y-2">
                {referenceLinks.map((ref, idx) => (
                  <li key={ref.id}>
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-surface-border bg-subtle/40 px-4 py-3 transition-colors hover:border-brand/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="font-mono text-xs font-bold text-copy-muted">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-copy-primary">
                            {ref.label}
                          </p>
                          <p className="truncate font-mono text-xs text-copy-muted">
                            {ref.url}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="size-4 shrink-0 text-brand" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Top clips */}
          {campaign.topClips.length > 0 && (
            <section aria-labelledby="top-clips-heading" className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6 space-y-4">
              <h2 id="top-clips-heading" className="flex items-center gap-2 text-lg font-bold text-copy-primary">
                <TrendingUp className="size-5 text-brand" aria-hidden="true" />
                Top clips in this campaign
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {campaign.topClips.map((clip, index) => {
                  const views = clip.finalViews ?? clip.latestViews ?? clip.baselineViews ?? 0;
                  return (
                    <li key={clip.id}>
                      <a
                        href={clip.postUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-3 rounded-xl border border-surface-border bg-subtle/40 p-4 transition-colors hover:border-brand/50"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-copy-muted">#{index + 1} · {clip.platform}</p>
                          <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-copy-primary">
                            {views.toLocaleString("en-ET")} views
                          </p>
                        </div>
                        <ExternalLink className="size-4 shrink-0 text-copy-muted" aria-hidden="true" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Creator's own submissions */}
          {campaign.mySubmissions && campaign.mySubmissions.length > 0 && (
            <section aria-labelledby="submissions-heading" className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6 space-y-3">
              <h2 id="submissions-heading" className="text-lg font-bold text-copy-primary">Your submissions</h2>
              <ul className="divide-y divide-border-subtle">
                {campaign.mySubmissions.map((submission) => (
                  <li key={submission.id} className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <a href={submission.postUrl} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-brand hover:underline">
                      <span className="truncate">{submission.postUrl}</span>
                      <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
                    </a>
                    <span className="shrink-0 rounded-lg bg-subtle px-2.5 py-1 text-xs font-semibold text-copy-secondary">
                      {submission.status.replaceAll("_", " ")}
                    </span>
                    {submission.rejectionReason && <p className="text-sm text-error">{submission.rejectionReason}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Campaign assets */}
          {assetUrl && (
            <section className="flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-bold text-copy-primary">Campaign assets</h2>
                <p className="mt-0.5 text-xs text-copy-secondary">Download approved logos, footage, and brand guidelines.</p>
              </div>
              <a
                href={assetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-surface-border bg-subtle/60 px-4 text-sm font-semibold text-copy-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <Download className="size-4" aria-hidden="true" />
                Download asset pack
              </a>
            </section>
          )}

          <p className="text-xs text-copy-muted">
            Campaign language preferences target content only; eyeta stays in English.
          </p>
        </div>

        {/* Right Sticky Action Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <section className="rounded-2xl border border-surface-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-copy-muted">
                {campaign.creatorCount} {campaign.creatorCount === 1 ? "creator" : "creators"} · {campaign.postCount} {campaign.postCount === 1 ? "post" : "posts"}
              </p>
              <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${isActive ? "text-success" : "text-copy-muted"}`}>
                <span className={`size-1.5 rounded-full ${isActive ? "bg-success" : "bg-copy-muted"}`} aria-hidden="true" />
                {isActive ? "Active" : "Ended"}
              </span>
            </div>

            {!isCreator ? (
              <div className="rounded-xl border border-warning/30 bg-warning/10 p-3.5 text-xs leading-relaxed text-copy-primary">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                  <p className="text-copy-secondary">
                    Sign in and connect a TikTok, Instagram, or YouTube account to submit.{" "}
                    <Link href="/sign-in" className="font-bold text-brand hover:underline">
                      Sign in
                    </Link>
                  </p>
                </div>
              </div>
            ) : !hasLinkedAccounts ? (
              <div className="rounded-xl border border-warning/30 bg-warning/10 p-3.5 text-xs leading-relaxed text-copy-primary">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                  <p className="text-copy-secondary">
                    Connect and verify a TikTok / Instagram / YouTube account to submit.{" "}
                    <Link href="/profile#social-accounts" className="font-bold text-brand hover:underline">
                      Connect now
                    </Link>
                  </p>
                </div>
              </div>
            ) : null}

            {isCreator ? (
              <ClipSubmissionDialog
                campaignId={campaign.id}
                accounts={creator?.socialAccounts ?? []}
                canSubmit={isActive}
                fundingMode={campaign.fundingMode}
                requiresBioLink={campaign.requiresBioLink}
                bioLinkUrl={bioLinkUrl}
              />
            ) : (
              <Link
                href="/sign-in"
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Submit your video <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            )}

            <p className="flex items-start gap-2 text-xs leading-5 text-copy-muted">
              <Zap className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span>No application needed — follow the brief, post your video and submit the link.</span>
            </p>

            <div className="border-t border-border-subtle pt-4 space-y-2.5">
              {isUnfunded ? (
                <>
                  <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-600 dark:text-rose-300">
                    <Heart className="lovely-heart-pulse size-4 fill-current" aria-hidden="true" />
                    Community · Just for Love
                  </h2>
                  <p className="text-xs leading-5 text-copy-secondary">
                    This is an unpaid community campaign — there is no ETB payout.
                  </p>
                  {campaign.perksSummary?.trim() ? (
                    <p className="rounded-xl border border-rose-300/50 bg-rose-500/8 px-3 py-2 text-xs leading-5 text-copy-primary dark:border-rose-400/30">
                      <strong className="font-semibold">Perks:</strong> {campaign.perksSummary}
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <h2 className="text-sm font-bold text-copy-primary">How you get paid</h2>
                  <p className="text-xs leading-5 text-copy-secondary">
                    Earn <strong className="font-semibold text-copy-primary">{formatRateLabel(campaign)}</strong> on new views gained after submission
                    {campaign.capPerPostSantim !== null ? ` (capped at ${formatEtb(campaign.capPerPostSantim)} per post)` : ""}. Example: 10K views earns{" "}
                    <strong className="font-mono font-semibold text-copy-primary">{formatEtb(examplePayout(campaign))}</strong>.
                  </p>
                  <details className="pt-1 text-xs text-copy-muted">
                    <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-copy-secondary hover:text-copy-primary">
                      <CircleHelp className="size-3.5" aria-hidden="true" />
                      How payout terms work
                    </summary>
                    <ul className="mt-2 space-y-1.5 leading-5">
                      <li><strong>CPM:</strong> Amount earned per 1,000 new verified views gained after submission.</li>
                      <li><strong>Baseline views:</strong> Views your post already had at submission; only views gained after count toward CPM.</li>
                    </ul>
                  </details>
                </>
              )}
            </div>
          </section>

          <ShareCampaignButton
            campaignId={campaign.id}
            campaignTitle={campaign.title}
            referralCode={referralCode}
            fundingMode={campaign.fundingMode}
          />
        </aside>
      </div>
    </div>
  );
}
