"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Flame, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LandingCampaignCardItem {
  id: string;
  title: string;
  brandName: string;
  type: string;
  coverImageUrl: string | null;
  platforms: string[];
  rateLabel: string;
  budgetLabel: string;
  remainingPercent: number;
  href: string;
  isSample?: boolean;
}

const categoryTabs = [
  { id: "ALL", label: "All", href: "/discover" },
  { id: "MUSIC", label: "Music", href: "/music" },
  { id: "CLIPPING", label: "Clipping", href: "/all" },
  { id: "UGC", label: "UGC", href: "/all" },
  { id: "LOGO", label: "Logo", href: "/brands" },
] as const;

const fallbackPosters = [
  "/video/posters/stage.jpg",
  "/video/posters/courtside.jpg",
  "/video/posters/jersey.jpg",
];

export const sampleCampaigns: LandingCampaignCardItem[] = [
  {
    id: "sample-1",
    title: "Mesob Sessions — Album Launch Clips",
    brandName: "Abyssinia Sound",
    type: "MUSIC",
    coverImageUrl: "/video/posters/stage.jpg",
    platforms: ["TIKTOK", "YOUTUBE"],
    rateLabel: "35 ETB / 1K views",
    budgetLabel: "25,000 ETB pool",
    remainingPercent: 72,
    href: "/discover",
    isSample: true,
  },
  {
    id: "sample-2",
    title: "Addis Hoops — Courtside Highlights",
    brandName: "Ethio Sports Live",
    type: "CLIPPING",
    coverImageUrl: "/video/posters/courtside.jpg",
    platforms: ["TIKTOK", "INSTAGRAM"],
    rateLabel: "30 ETB / 1K views",
    budgetLabel: "40,000 ETB pool",
    remainingPercent: 58,
    href: "/discover",
    isSample: true,
  },
  {
    id: "sample-3",
    title: "Game Day Jersey Drop",
    brandName: "Zema Streetwear",
    type: "UGC",
    coverImageUrl: "/video/posters/jersey.jpg",
    platforms: ["INSTAGRAM", "TIKTOK"],
    rateLabel: "42 ETB / 1K views",
    budgetLabel: "18,000 ETB pool",
    remainingPercent: 84,
    href: "/discover",
    isSample: true,
  },
];

function formatPlatform(p: string) {
  if (p === "TIKTOK") return "TikTok";
  if (p === "INSTAGRAM") return "Reels";
  if (p === "YOUTUBE") return "Shorts";
  return p;
}

export function LiveCampaignsShowcase({
  campaigns,
}: {
  campaigns: LandingCampaignCardItem[];
}) {
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const isSampleMode = campaigns.length === 0;
  const source = isSampleMode ? sampleCampaigns : campaigns;

  const filtered =
    activeTab === "ALL"
      ? source.slice(0, 3)
      : source.filter((c) => c.type === activeTab).slice(0, 3);

  const displayed = filtered.length > 0 ? filtered : source.slice(0, 3);

  return (
    <section
      id="live-campaigns"
      aria-labelledby="live-campaigns-heading"
      className="mx-auto max-w-[82rem] px-[clamp(1rem,4vw,3.5rem)] py-16 sm:py-22"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface px-3.5 py-1 text-xs font-semibold text-copy-secondary">
            <Flame className="size-3.5 text-brand" aria-hidden="true" />
            {isSampleMode ? "Sample campaign briefs" : "Live campaigns open now"}
          </div>
          <h2
            id="live-campaigns-heading"
            className="mt-4 text-3xl font-extrabold tracking-tight text-copy-primary sm:text-4xl"
          >
            Pick a brief. Clip it. Get paid.
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-copy-secondary sm:text-base">
            Every campaign displays its ETB payout rate, platforms, and remaining budget upfront before you post.
          </p>
        </div>

        <Link
          href="/discover"
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-surface-border bg-surface px-4 py-2 text-sm font-semibold text-copy-primary transition-colors hover:border-brand hover:text-brand"
        >
          View all campaigns
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      {/* Category Filter Pills */}
      <div
        className="mt-8 flex flex-wrap items-center gap-2"
        role="tablist"
        aria-label="Filter campaigns by type"
      >
        {categoryTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-semibold transition-all",
                active
                  ? "bg-[#0F3D3E] text-[#F6F1E9] shadow-sm dark:bg-[#F6F1E9] dark:text-[#0A0F14]"
                  : "border border-surface-border bg-surface text-copy-secondary hover:border-copy-primary/40 hover:text-copy-primary",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Campaign Cards Grid */}
      <div className="mt-7 grid gap-5 md:grid-cols-3">
        {displayed.map((campaign, idx) => {
          const thumb = campaign.coverImageUrl || fallbackPosters[idx % fallbackPosters.length];
          return (
            <Link
              key={campaign.id}
              href={campaign.href}
              className="group flex flex-col overflow-hidden rounded-3xl border border-surface-border bg-surface shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-lg"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0F3D3E]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumb}
                  alt={campaign.title}
                  className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0F14]/75 via-[#0A0F14]/15 to-transparent" />

                <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#0A0F14]/65 px-2.5 py-1 text-[11px] font-semibold text-[#F6F1E9] backdrop-blur-md">
                    {campaign.type}
                  </span>
                  {campaign.isSample && (
                    <span className="rounded-full bg-[#EADCC8]/95 px-2.5 py-1 text-[10px] font-bold text-[#0F3D3E]">
                      Sample
                    </span>
                  )}
                </div>

                <div className="absolute right-3 bottom-3 left-3 flex items-end justify-between gap-2">
                  <span className="rounded-full border border-[#06D6A0]/45 bg-[#06D6A0]/20 px-3 py-1 text-xs font-bold tabular-nums text-[#5EF2C8] backdrop-blur-md">
                    {campaign.rateLabel}
                  </span>
                  <span className="grid size-8 place-items-center rounded-full bg-white/90 text-[#0F3D3E] transition-transform group-hover:scale-110">
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <p className="text-xs font-semibold text-copy-muted">{campaign.brandName}</p>
                <h3 className="mt-1 line-clamp-2 text-base font-bold leading-snug text-copy-primary group-hover:text-brand">
                  {campaign.title}
                </h3>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(campaign.platforms.length > 0 ? campaign.platforms : ["TIKTOK", "REELS"]).map(
                    (platform) => (
                      <span
                        key={platform}
                        className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-copy-secondary"
                      >
                        {formatPlatform(platform)}
                      </span>
                    ),
                  )}
                </div>

                <div className="mt-auto pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-copy-secondary">
                      <Wallet className="size-3.5 text-brand" aria-hidden="true" />
                      {campaign.budgetLabel}
                    </span>
                    <span className="font-bold tabular-nums text-copy-primary">
                      {campaign.remainingPercent}% left
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-500"
                      style={{ width: `${Math.max(8, campaign.remainingPercent)}%` }}
                    />
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

