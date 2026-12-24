"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Clapperboard, Clock3, Gamepad2, Heart, Music2, Video } from "lucide-react";
import { formatEtb } from "@/lib/utils";
import type { listPublicCampaigns } from "@/lib/campaigns/public";

type CampaignCardData = Awaited<ReturnType<typeof listPublicCampaigns>>[number];

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function formatPostedAgo(date: Date) {
  const hours = Math.floor((Date.now() - date.getTime()) / 3_600_000);
  if (hours < 1) return relativeTime.format(0, "hour");
  if (hours < 24) return relativeTime.format(-hours, "hour");
  return relativeTime.format(-Math.floor(hours / 24), "day");
}

const emptySubscribe = () => () => {};

function PostedAgo({ date }: { date: Date }) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  return <>{isClient ? formatPostedAgo(new Date(date)) : ""}</>;
}

function formatCampaignRate(campaign: CampaignCardData) {
  const parts: string[] = [];
  if (campaign.flatFeeSantim > 0) parts.push(formatEtb(campaign.flatFeeSantim));
  if (campaign.cpmSantim && campaign.cpmSantim > 0) parts.push(formatEtb(campaign.cpmSantim));
  if (campaign.cpmSantim && campaign.cpmSantim > 0) return `${parts.join(" + ")} / 1K views`;
  return `${parts[0] ?? formatEtb(0)} / approved post`;
}

function estimateForTenThousandViews(campaign: CampaignCardData) {
  let estimate = campaign.flatFeeSantim + (campaign.cpmSantim ?? 0) * 10;
  if (campaign.capPerPostSantim !== undefined && campaign.capPerPostSantim !== null) {
    estimate = Math.min(estimate, campaign.capPerPostSantim);
  }
  return estimate;
}

export function CampaignCard({
  campaign,
  featured = false,
  compact = false,
}: {
  campaign: CampaignCardData;
  featured?: boolean;
  compact?: boolean;
}) {
  const isUnfunded = campaign.fundingMode === "UNFUNDED";
  const lowBudget = !isUnfunded && campaign.remainingBudgetPercent < 25;
  const ArtIcon = campaign.type === "MUSIC"
    ? Music2
    : campaign.type === "LOGO"
      ? Gamepad2
      : campaign.type === "UGC"
        ? Video
        : Clapperboard;

  const imageIsValid =
    (campaign.coverImageUrl?.startsWith("https://") ||
      campaign.coverImageUrl?.startsWith("/")) ??
    false;

  return (
    <article className={`group relative overflow-hidden rounded-2xl border bg-surface transition-colors ${
      isUnfunded
        ? "lovely-shimmer border-rose-300/60 hover:border-rose-400 dark:border-rose-400/35 dark:hover:border-rose-400/60"
        : "border-surface-border hover:border-brand/60"
    } ${
      featured
        ? "w-full shrink-0 snap-start p-3 sm:w-[calc(50%-0.5rem)] sm:p-4"
        : compact
          ? "w-[14rem] shrink-0 snap-start p-3"
          : "min-w-0 p-3"
    }`}>
      <div className={`flex ${featured ? "min-h-52 gap-4" : compact ? "flex-col gap-3" : "gap-3"}`}>
        <div className={`relative shrink-0 overflow-hidden rounded-xl bg-subtle ${
          featured ? "min-h-52 w-[38%]" : compact ? "aspect-[16/10] w-full" : "aspect-square w-20 sm:w-24"
        }`} aria-hidden="true">
          {imageIsValid ? (
            <Image
              src={campaign.coverImageUrl!}
              alt=""
              fill
              unoptimized
              sizes={featured ? "(max-width: 640px) 90vw, 48vw" : compact ? "224px" : "96px"}
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-subtle text-brand">
              <ArtIcon className="size-8 stroke-[1.5]" />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <p className="truncate text-xs font-medium text-copy-muted">
                <span className="capitalize">{campaign.type.toLowerCase()}</span><span aria-hidden="true"> · </span><PostedAgo date={campaign.createdAt} />
              </p>
              {isUnfunded ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-300">
                  <Heart className="lovely-heart-pulse size-2.5 fill-current" aria-hidden="true" />
                  Free
                </span>
              ) : lowBudget ? (
                <span className="shrink-0 rounded-md bg-warning/15 px-1.5 py-0.5 text-[10px] font-bold text-warning">Low funds</span>
              ) : null}
            </div>
            <h3 className={`${featured ? "mt-2 text-lg sm:text-xl" : "mt-1 text-sm"} line-clamp-2 font-bold leading-snug text-copy-primary`}>
              <Link href={`/campaigns/${campaign.id}`} className="outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-brand">
                {campaign.title}
              </Link>
            </h3>
            {featured && <p className="mt-1 truncate text-xs text-copy-muted">{campaign.brand.name}</p>}
          </div>

          <div className={`flex items-end justify-between gap-2 ${featured ? "mt-auto" : ""}`}>
            {isUnfunded ? (
              <div className="min-w-0">
                <p className={`inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-300 ${featured ? "text-base" : "text-xs"}`}>
                  <Heart className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>Community · Just for Love</span>
                </p>
                <p className="truncate text-[11px] text-copy-muted">
                  {campaign.perksSummary?.trim() ? campaign.perksSummary : "Unpaid community campaign"}
                </p>
              </div>
            ) : (
              <div className="min-w-0 text-right">
                <p className={`font-semibold tabular-nums text-copy-primary ${featured ? "text-lg" : "text-sm"}`}>{formatCampaignRate(campaign).replace(" / 1K views", "")}</p>
                <p className="text-[11px] text-copy-muted">{campaign.cpmSantim ? (campaign.flatFeeSantim > 0 ? "Per post + 1K views" : "Per 1K views") : "Per approved post"}</p>
              </div>
            )}
            {!compact && <ArrowUpRight className="mb-0.5 size-4 shrink-0 text-copy-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />}
          </div>
        </div>
      </div>

      {isUnfunded ? (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-rose-500/15" aria-hidden="true">
            <div className="h-full w-full rounded-full bg-gradient-to-r from-rose-400/70 via-amber-300/70 to-rose-400/70" />
          </div>
          {!compact && (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-copy-muted">
              <span className="truncate">No ETB payout · Creator love</span>
              <span className="inline-flex shrink-0 items-center gap-1"><Clock3 className="size-3.5" aria-hidden="true" /> {new Intl.DateTimeFormat("en-ET", { day: "numeric", month: "short" }).format(campaign.endsAt)}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-end gap-2 text-xs">
            <span className="font-mono font-semibold tabular-nums text-copy-primary">{formatEtb(campaign.remainingBudgetSantim)} left</span>
          </div>
          <div role="progressbar" aria-label="Remaining campaign budget" aria-valuemin={0} aria-valuemax={100} aria-valuenow={campaign.remainingBudgetPercent} className="h-1.5 overflow-hidden rounded-full bg-subtle">
            <div className={`h-full rounded-full ${lowBudget ? "bg-warning" : "bg-brand"}`} style={{ width: `${campaign.remainingBudgetPercent}%` }} />
          </div>
          {!compact && (
            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-copy-muted">
              <span>{formatEtb(estimateForTenThousandViews(campaign))} at 10K views</span>
              <span className="inline-flex items-center gap-1"><Clock3 className="size-3.5" aria-hidden="true" /> {new Intl.DateTimeFormat("en-ET", { day: "numeric", month: "short" }).format(campaign.endsAt)}</span>
            </div>
          )}
        </div>
      )}
    </article>
  );
}