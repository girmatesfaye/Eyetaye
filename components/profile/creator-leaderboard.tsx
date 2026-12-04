"use client";

import Link from "next/link";
import { ArrowUpRight, Award, Eye, Flame, Trophy } from "lucide-react";
import type { CreatorLeaderboardSummary } from "@/lib/profile/leaderboard-math";
import { cn, formatEtb } from "@/lib/utils";

const platformShort: Record<"TIKTOK" | "INSTAGRAM" | "YOUTUBE", string> = {
  TIKTOK: "TT",
  INSTAGRAM: "IG",
  YOUTUBE: "YT",
};

function formatCompactViews(views: number): string {
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return views.toLocaleString("en-US");
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-amber-500/20 font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
        #1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-slate-400/20 font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-orange-500/20 font-mono text-xs font-bold text-orange-700 dark:text-orange-300">
        #3
      </span>
    );
  }
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-subtle font-mono text-xs font-semibold text-copy-secondary">
      #{rank}
    </span>
  );
}

export function CreatorLeaderboard({
  leaderboard,
}: {
  leaderboard: CreatorLeaderboardSummary;
}) {
  const { topCreators, currentUser } = leaderboard;
  const userInTopList = topCreators.some((entry) => entry.isCurrentUser);

  return (
    <section
      aria-labelledby="leaderboard-heading"
      className="rounded-2xl border border-surface-border bg-surface p-5"
    >
      <div className="flex items-start justify-between gap-3 border-b border-surface-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-brand" aria-hidden="true" />
            <h2 id="leaderboard-heading" className="text-base font-bold text-copy-primary">
              Creator leaderboard
            </h2>
          </div>
          <p className="mt-1 text-xs text-copy-muted">
            Ranked by verified views across approved and settled clips.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-subtle px-2.5 py-1 font-mono text-[11px] font-semibold text-copy-secondary">
          {currentUser.totalRankedCreators} ranked
        </span>
      </div>

      {topCreators.length === 0 ? (
        <div className="py-8 text-center">
          <Award className="mx-auto size-7 text-copy-muted" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-copy-primary">No ranked creators yet</p>
          <p className="mt-1 text-xs text-copy-muted">
            Submit an eligible clip in Discover to claim the #1 spot.
          </p>
          <Link
            href="/discover"
            className="mt-4 inline-flex items-center gap-1 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover"
          >
            Browse campaigns
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <ol className="mt-4 space-y-2">
          {topCreators.map((creator) => {
            const row = (
              <div
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-colors",
                  creator.isCurrentUser
                    ? "border-brand/50 bg-brand-dim"
                    : "border-transparent bg-base hover:border-surface-border",
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <RankBadge rank={creator.rank} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-copy-primary">
                        {creator.displayName}
                      </span>
                      {creator.isCurrentUser && (
                        <span className="shrink-0 rounded-md bg-brand px-1.5 py-0.5 text-[10px] font-bold text-on-brand">
                          You
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-copy-muted">
                      <span>{creator.clipCount} {creator.clipCount === 1 ? "clip" : "clips"}</span>
                      {creator.platforms.length > 0 && (
                        <span className="font-mono">
                          {creator.platforms.map((p) => platformShort[p]).join(" / ")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="flex items-center justify-end gap-1 font-mono text-xs font-bold tabular-nums text-copy-primary">
                    <Eye className="size-3 text-copy-muted" aria-hidden="true" />
                    {formatCompactViews(creator.totalViews)}
                  </p>
                  {creator.earnedSantim > 0 && (
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-copy-muted">
                      {formatEtb(creator.earnedSantim)}
                    </p>
                  )}
                </div>
              </div>
            );

            return (
              <li key={creator.userId}>
                {creator.portfolioHandle ? (
                  <Link
                    href={`/u/${encodeURIComponent(creator.portfolioHandle)}`}
                    className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    {row}
                  </Link>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ol>
      )}

      {!userInTopList && topCreators.length > 0 && (
        <div className="mt-4 border-t border-surface-border pt-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-brand/40 bg-brand-dim px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand font-mono text-xs font-bold text-on-brand">
                {currentUser.rank ? `#${currentUser.rank}` : "—"}
              </span>
              <div>
                <p className="text-xs font-bold text-copy-primary">Your current place</p>
                <p className="text-[11px] text-copy-secondary">
                  {currentUser.rank
                    ? `${currentUser.clipCount} clips · ${formatCompactViews(currentUser.totalViews)} views`
                    : "No approved clips yet"}
                </p>
              </div>
            </div>
            {currentUser.viewsToNextRank !== null && currentUser.nextRank !== null && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-surface px-2 py-1 font-mono text-[11px] font-semibold text-copy-primary">
                <Flame className="size-3 text-brand" aria-hidden="true" />
                +{formatCompactViews(currentUser.viewsToNextRank)} to #{currentUser.nextRank}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

