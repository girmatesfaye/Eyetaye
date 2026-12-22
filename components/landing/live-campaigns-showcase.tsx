"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Flame } from "lucide-react";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import type { listPublicCampaigns } from "@/lib/campaigns/public";
import { cn } from "@/lib/utils";

export type LandingCampaignCardData = Awaited<ReturnType<typeof listPublicCampaigns>>[number];

const categoryTabs = [
  { id: "ALL", label: "All", href: "/discover" },
  { id: "MUSIC", label: "Music", href: "/music" },
  { id: "CLIPPING", label: "Clipping", href: "/all" },
  { id: "UGC", label: "UGC", href: "/all" },
  { id: "LOGO", label: "Logo", href: "/brands" },
] as const;

const sampleCreatedAt = new Date("2026-12-20T10:00:00.000Z");
const sampleEndsAt = new Date("2027-01-15T23:59:59.000Z");

export const sampleCampaigns: LandingCampaignCardData[] = [
  {
    id: "sample-1",
    title: "Mesob Sessions — Album Launch Clips",
    coverImageUrl: "/video/posters/stage.jpg",
    type: "MUSIC",
    fundingMode: "PREPAID",
    perksSummary: null,
    categories: ["MUSIC"],
    languages: ["Amharic", "English"],
    platforms: ["TIKTOK", "YOUTUBE"],
    budgetSantim: 2_500_000,
    spentSantim: 700_000,
    remainingBudgetSantim: 1_800_000,
    remainingBudgetPercent: 72,
    cpmSantim: 3_500,
    flatFeeSantim: 0,
    capPerPostSantim: 150_000,
    endsAt: sampleEndsAt,
    createdAt: sampleCreatedAt,
    isFeatured: true,
    brand: { name: "Abyssinia Sound" },
  },
  {
    id: "sample-2",
    title: "Addis Hoops — Courtside Highlights",
    coverImageUrl: "/video/posters/courtside.jpg",
    type: "CLIPPING",
    fundingMode: "PREPAID",
    perksSummary: null,
    categories: ["SPORTS"],
    languages: ["Amharic", "English"],
    platforms: ["TIKTOK", "INSTAGRAM"],
    budgetSantim: 4_000_000,
    spentSantim: 1_680_000,
    remainingBudgetSantim: 2_320_000,
    remainingBudgetPercent: 58,
    cpmSantim: 3_000,
    flatFeeSantim: 0,
    capPerPostSantim: 200_000,
    endsAt: sampleEndsAt,
    createdAt: sampleCreatedAt,
    isFeatured: false,
    brand: { name: "Ethio Sports Live" },
  },
  {
    id: "sample-3",
    title: "Game Day Jersey Drop",
    coverImageUrl: "/video/posters/jersey.jpg",
    type: "UGC",
    fundingMode: "PREPAID",
    perksSummary: null,
    categories: ["FASHION"],
    languages: ["English"],
    platforms: ["INSTAGRAM", "TIKTOK"],
    budgetSantim: 1_800_000,
    spentSantim: 288_000,
    remainingBudgetSantim: 1_512_000,
    remainingBudgetPercent: 84,
    cpmSantim: 4_200,
    flatFeeSantim: 0,
    capPerPostSantim: 120_000,
    endsAt: sampleEndsAt,
    createdAt: sampleCreatedAt,
    isFeatured: false,
    brand: { name: "Zema Streetwear" },
  },
];

export function LiveCampaignsShowcase({
  campaigns,
}: {
  campaigns: LandingCampaignCardData[];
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

      {/* Exact Discover Page Campaign Cards Grid */}
      <div className="mt-7 grid gap-4 md:grid-cols-3">
        {displayed.map((campaign) => (
          <CampaignCard key={campaign.id} campaign={campaign} />
        ))}
      </div>
    </section>
  );
}

