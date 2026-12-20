// Public creator portfolio page showcasing verified views, settled campaigns, and linked handles without private PII.
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  ExternalLink,
  Film,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { SharePortfolioButton } from "@/components/profile/share-portfolio-button";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

function PlatformIcon({ platform }: { platform: string }) {
  if (platform === "TIKTOK") {
    return (
      <svg viewBox="0 0 24 24" className="size-3.5 shrink-0 fill-current" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52V6.78a4.85 4.85 0 0 1-1-.09z" />
      </svg>
    );
  }
  if (platform === "INSTAGRAM") {
    return (
      <svg
        viewBox="0 0 24 24"
        className="size-3.5 shrink-0 fill-none stroke-current"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-3.5 shrink-0 fill-current" aria-hidden="true">
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81zM9.75 15.02V8.98L15.5 12l-5.75 3.02z" />
    </svg>
  );
}

function getInitials(name: string): string {
  const cleaned = name.replace(/^@/, "").trim();
  const parts = cleaned.split(/[\s_.-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase() || "EC";
}

function formatPlatformName(platform: string): string {
  if (platform === "TIKTOK") return "TikTok";
  if (platform === "INSTAGRAM") return "Instagram";
  if (platform === "YOUTUBE") return "YouTube";
  return platform;
}

function compactViews(views: number): string {
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (views >= 10_000) return `${(views / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return views.toLocaleString("en-ET");
}

async function findPublicCreator(rawHandle: string) {
  const clean = decodeURIComponent(rawHandle).trim().replace(/^@/, "");
  if (!clean || clean.length > 100) return null;

  const creatorSelect = {
    id: true,
    name: true,
    username: true,
    telegramUsername: true,
    createdAt: true,
    socialAccounts: {
      where: { isActive: true },
      select: { platform: true, handle: true },
    },
    submissions: {
      where: { status: "SETTLED" as const },
      orderBy: [{ finalViews: "desc" as const }, { settledAt: "desc" as const }],
      take: 12,
      select: {
        id: true,
        platform: true,
        postUrl: true,
        finalViews: true,
        payoutSantim: true,
        campaign: { select: { id: true, title: true } },
      },
    },
  };

  const byUsername = await prisma.user.findFirst({
    where: {
      role: "CREATOR",
      isBanned: false,
      username: { equals: clean, mode: "insensitive" },
    },
    select: creatorSelect,
  });
  if (byUsername) return byUsername;

  return prisma.user.findFirst({
    where: {
      role: "CREATOR",
      isBanned: false,
      OR: [
        { telegramUsername: { equals: clean, mode: "insensitive" } },
        { id: clean },
        { socialAccounts: { some: { isActive: true, handle: { equals: clean, mode: "insensitive" } } } },
        { socialAccounts: { some: { isActive: true, handle: { equals: `@${clean}`, mode: "insensitive" } } } },
      ],
    },
    orderBy: { createdAt: "asc" },
    select: creatorSelect,
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const creator = await findPublicCreator(handle).catch(() => null);
  if (!creator) {
    return { title: "Creator Portfolio" };
  }
  const displayHandle = creator.username
    ? `@${creator.username}`
    : creator.telegramUsername
      ? `@${creator.telegramUsername}`
      : creator.socialAccounts[0]?.handle ?? "Creator";
  const display = creator.name?.trim() || displayHandle;
  const totalViews = creator.submissions.reduce((sum, s) => sum + (s.finalViews ?? 0), 0);
  const title = `${display} — Verified Eyetaye Creator`;
  const description = `${totalViews.toLocaleString("en-US")} verified views across ${creator.submissions.length} settled posts on Eyetaye.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      siteName: "Eyetaye",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default function PublicCreatorProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  return (
    <Suspense
      fallback={
        <p role="status" className="mx-auto max-w-3xl p-8 text-sm text-copy-muted">
          Loading creator portfolio…
        </p>
      }
    >
      <CreatorPortfolioContent params={params} />
    </Suspense>
  );
}

async function CreatorPortfolioContent({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const [creator, session] = await Promise.all([
    findPublicCreator(handle),
    getSession(),
  ]);
  if (!creator) notFound();

  const isOwner = Boolean(session && session.userId === creator.id);
  const displayHandle = creator.username
    ? `@${creator.username}`
    : creator.telegramUsername
      ? `@${creator.telegramUsername}`
      : creator.socialAccounts[0]?.handle ?? "Verified Creator";
  const displayName = creator.name?.trim() || displayHandle;
  const totalViews = creator.submissions.reduce((sum, s) => sum + (s.finalViews ?? 0), 0);
  const totalEarnedSantim = isOwner
    ? creator.submissions.reduce((sum, s) => sum + (s.payoutSantim ?? 0), 0)
    : 0;
  const settledCount = creator.submissions.length;
  const avgViews = settledCount > 0 ? Math.round(totalViews / settledCount) : 0;
  const memberSince = new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
  }).format(creator.createdAt);

  return (
    <div className="min-h-dvh overflow-x-clip bg-base text-copy-primary">
      <header className="sticky top-0 z-20 border-b border-surface-border bg-surface/90 backdrop-blur">
        <nav className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link
            href="/discover"
            className="inline-flex min-w-0 items-center gap-2 text-sm font-bold text-copy-primary"
          >
            <strong className="inline-flex h-7 shrink-0 items-center rounded-lg bg-brand px-2.5 text-xs font-extrabold text-on-brand">
              Eyetaye
            </strong>
            <small className="truncate text-xs font-medium text-copy-muted">
              Creator Card
            </small>
          </Link>
          <Link
            href="/discover"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-surface-border bg-base px-3 py-1.5 text-xs font-semibold text-copy-primary transition-colors hover:bg-subtle"
          >
            Browse
            <ArrowUpRight className="size-3.5 text-brand" aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-8">
        {/* Shareable Creator Identity Card */}
        <section className="relative overflow-hidden rounded-3xl bg-brand text-on-brand shadow-lg">
          <div className="space-y-6 p-5 sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                <div
                  aria-hidden="true"
                  className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/25 bg-white/15 font-mono text-xl font-extrabold tracking-tight text-white sm:size-16 sm:text-2xl"
                >
                  {getInitials(displayName)}
                </div>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <ShieldCheck className="size-3 shrink-0" aria-hidden="true" />
                    Verified Creator
                  </span>
                  <h1 className="mt-1.5 truncate text-xl font-bold tracking-tight sm:text-3xl">
                    {displayName}
                  </h1>
                  <p className="truncate text-xs text-white/80 sm:text-sm">
                    {creator.name?.trim() ? `${displayHandle} · ` : ""}Joined {memberSince}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                <SharePortfolioButton
                  displayName={displayName}
                  handle={displayHandle}
                  totalViews={totalViews}
                  settledClips={settledCount}
                  platforms={creator.socialAccounts.map((a) => a.platform)}
                  earnedSantim={totalEarnedSantim}
                  canShowEarnings={isOwner}
                  label="Share"
                  className="h-8 gap-1 rounded-full bg-white px-3 text-xs font-bold text-[#0F3D3E] hover:bg-white/90 sm:h-9 sm:gap-1.5 sm:px-4"
                />
              </div>
            </div>

            {creator.socialAccounts.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {creator.socialAccounts.map((acc, idx) => (
                  <li
                    key={idx}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <PlatformIcon platform={acc.platform} />
                    <span className="truncate">
                      {formatPlatformName(acc.platform)} · {acc.handle}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <section
              aria-label="Creator stats"
              className="grid grid-cols-3 gap-2 border-t border-white/15 pt-5 sm:gap-3"
            >
              <article className="min-w-0 rounded-2xl border border-white/15 bg-black/20 p-3 sm:p-4">
                <p className="flex items-center gap-1 truncate text-[10px] font-medium uppercase tracking-wider text-white/75 sm:text-xs">
                  <TrendingUp className="hidden size-3.5 shrink-0 text-amber-300 sm:block" aria-hidden="true" />
                  Views
                </p>
                <p className="mt-1 truncate font-mono text-lg font-bold tabular-nums sm:mt-1.5 sm:text-2xl">
                  {compactViews(totalViews)}
                </p>
              </article>
              <article className="min-w-0 rounded-2xl border border-white/15 bg-black/20 p-3 sm:p-4">
                <p className="flex items-center gap-1 truncate text-[10px] font-medium uppercase tracking-wider text-white/75 sm:text-xs">
                  <Film className="hidden size-3.5 shrink-0 text-amber-300 sm:block" aria-hidden="true" />
                  Clips
                </p>
                <p className="mt-1 truncate font-mono text-lg font-bold tabular-nums sm:mt-1.5 sm:text-2xl">
                  {settledCount}
                </p>
              </article>
              <article className="min-w-0 rounded-2xl border border-white/15 bg-black/20 p-3 sm:p-4">
                <p className="flex items-center gap-1 truncate text-[10px] font-medium uppercase tracking-wider text-white/75 sm:text-xs">
                  Avg / clip
                </p>
                <p className="mt-1 truncate font-mono text-lg font-bold tabular-nums sm:mt-1.5 sm:text-2xl">
                  {compactViews(avgViews)}
                </p>
              </article>
            </section>
          </div>
        </section>

        {/* Top Settled Clips */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-copy-primary">Top Settled Clips</h2>
            {settledCount > 0 && (
              <span className="rounded-full bg-subtle px-2.5 py-0.5 font-mono text-xs font-semibold text-copy-secondary">
                {settledCount}
              </span>
            )}
          </div>
          {creator.submissions.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-surface-border bg-surface p-6 text-center text-sm text-copy-muted">
              No settled clips yet.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle overflow-hidden rounded-2xl border border-surface-border bg-surface">
              {creator.submissions.map((clip) => (
                <li
                  key={clip.id}
                  className="flex items-center justify-between gap-3 p-3.5 transition-colors hover:bg-subtle/40 sm:gap-4 sm:p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-dim text-brand">
                      <PlatformIcon platform={clip.platform} />
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/campaigns/${clip.campaign.id}`}
                        className="block truncate text-sm font-semibold text-copy-primary hover:text-brand"
                      >
                        {clip.campaign.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-copy-muted">
                        {formatPlatformName(clip.platform)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <p className="font-mono text-xs font-bold tabular-nums text-copy-primary sm:text-sm">
                      {compactViews(clip.finalViews ?? 0)}{" "}
                      <span className="font-sans font-normal text-copy-muted">views</span>
                    </p>
                    <a
                      href={clip.postUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open clip"
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-surface-border bg-base text-copy-secondary transition-colors hover:bg-subtle hover:text-copy-primary"
                    >
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Share Footer CTA */}
        <section className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-surface-border bg-surface p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="min-w-0">
            <p className="text-sm font-bold text-copy-primary">
              Verified results on Eyetaye
            </p>
            <p className="mt-0.5 text-xs text-copy-secondary">
              Views are tracked and verified through official platform APIs.
            </p>
          </div>
          <Link
            href="/discover"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-bold text-on-brand transition-colors hover:bg-brand-hover"
          >
            Explore campaigns
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </section>
      </main>
    </div>
  );
}
