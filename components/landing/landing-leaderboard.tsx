"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Crown, Eye, Flame, Trophy } from "lucide-react";
import type { LeaderboardEntry } from "@/lib/profile/leaderboard-math";
import { cn, formatEtb } from "@/lib/utils";

const SAMPLE_CREATORS: LeaderboardEntry[] = [
  {
    userId: "sample-1",
    displayName: "@selam_edits",
    portfolioHandle: null,
    platforms: ["TIKTOK", "INSTAGRAM"],
    totalViews: 482_400,
    clipCount: 9,
    earnedSantim: 1_920_000,
    rank: 1,
    isCurrentUser: false,
  },
  {
    userId: "sample-2",
    displayName: "@dawit_clips",
    portfolioHandle: null,
    platforms: ["YOUTUBE", "TIKTOK"],
    totalViews: 341_900,
    clipCount: 7,
    earnedSantim: 1_360_000,
    rank: 2,
    isCurrentUser: false,
  },
  {
    userId: "sample-3",
    displayName: "@hana_reels",
    portfolioHandle: null,
    platforms: ["INSTAGRAM"],
    totalViews: 218_500,
    clipCount: 5,
    earnedSantim: 874_000,
    rank: 3,
    isCurrentUser: false,
  },
  {
    userId: "sample-4",
    displayName: "@biruk_cuts",
    portfolioHandle: null,
    platforms: ["TIKTOK"],
    totalViews: 154_200,
    clipCount: 4,
    earnedSantim: 616_800,
    rank: 4,
    isCurrentUser: false,
  },
  {
    userId: "sample-5",
    displayName: "@miki_shorts",
    portfolioHandle: null,
    platforms: ["YOUTUBE"],
    totalViews: 98_600,
    clipCount: 3,
    earnedSantim: 394_400,
    rank: 5,
    isCurrentUser: false,
  },
];

const platformLabel: Record<"TIKTOK" | "INSTAGRAM" | "YOUTUBE", string> = {
  TIKTOK: "TikTok",
  INSTAGRAM: "Instagram",
  YOUTUBE: "YouTube",
};

function AnimatedCounter({ target, active }: { target: number; active: boolean }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!active) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      queueMicrotask(() => setValue(target));
      return;
    }

    let rafId = 0;
    const durationMs = 950;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, active]);

  return <>{(active ? value : 0).toLocaleString("en-US")}</>;
}

export function LandingLeaderboard({
  creators,
}: {
  creators: LeaderboardEntry[];
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  const isSample = creators.length === 0;
  const rows = isSample ? SAMPLE_CREATORS : creators;
  const topViews = Math.max(1, rows[0]?.totalViews ?? 1);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      queueMicrotask(() => setVisible(true));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="leaderboard"
      aria-labelledby="landing-leaderboard-heading"
      className="mx-auto max-w-[82rem] px-[clamp(1rem,4vw,3.5rem)] py-16 sm:py-24"
    >
      <div className="relative overflow-hidden rounded-3xl border border-surface-border bg-[#0A0F14] p-5 text-[#F6F1E9] shadow-xl sm:p-10">
        {/* Subtle ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-[#0F3D3E]/55 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 size-72 rounded-full bg-[#C6601F]/22 blur-3xl"
        />

        <div className="relative grid gap-8 lg:grid-cols-[1fr_1.35fr] lg:items-center">
          {/* Left Copy & CTA */}
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2E6F73]/50 bg-[#0F3D3E]/80 px-3.5 py-1.5 text-xs font-semibold text-[#EADCC8]">
              <span className="size-2 animate-pulse rounded-full bg-[#06D6A0]" aria-hidden="true" />
              {isSample ? "Sample creator standings" : "Live creator standings"}
            </div>

            <h2
              id="landing-leaderboard-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
            >
              Top clippers on the board.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/80 sm:text-base">
              Every approved clip earns verified views. Climb the rankings, build your public
              portfolio, and turn views into verified ETB earnings.
            </p>

            {/* #1 Spotlight Card */}
            {rows[0] && (
              <div
                className={cn(
                  "mt-6 rounded-2xl border border-[#2E6F73]/60 bg-[#0F3D3E]/65 p-4 transition-all duration-700",
                  visible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#06D6A0]/15 text-[#06D6A0]">
                      <Crown className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#06D6A0]">
                        Current #1 leader
                      </p>
                      <p className="truncate text-base font-bold text-[#F6F1E9]">{rows[0].displayName}</p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-lg font-extrabold tabular-nums text-[#06D6A0]">
                      <AnimatedCounter target={rows[0].totalViews} active={visible} />
                    </p>
                    <p className="text-[11px] text-white/70">verified views</p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/sign-up"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#C6601F] px-6 text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-[#A84F16]"
              >
                Claim your spot
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/profile"
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#EADCC8]/25 bg-white/8 px-5 text-sm font-semibold text-[#F6F1E9] transition-colors hover:bg-white/15"
              >
                Check your rank
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right Animated Leaderboard Rows */}
          <div className="min-w-0 rounded-2xl border border-white/15 bg-black/25 p-4 backdrop-blur-sm sm:p-5">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3 text-xs font-semibold text-white/75">
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="size-3.5 text-amber-300" aria-hidden="true" />
                Top {rows.length} Creators
              </span>
              <span>Verified views</span>
            </div>

            <ol className="space-y-2.5">
              {rows.map((creator, index) => {
                const widthPct = Math.max(12, Math.round((creator.totalViews / topViews) * 100));
                const delayMs = index * 95;
                const rowContent = (
                  <div
                    style={{ transitionDelay: `${delayMs}ms` }}
                    className={cn(
                      "group relative overflow-hidden rounded-xl border border-white/10 bg-white/5 px-3.5 py-3 transition-all duration-700 hover:border-white/25 hover:bg-white/10",
                      visible ? "translate-x-0 opacity-100" : "translate-x-6 opacity-0",
                    )}
                  >
                    {/* Animated fill bar */}
                    <div
                      aria-hidden="true"
                      style={{
                        width: visible ? `${widthPct}%` : "0%",
                        transitionDelay: `${delayMs + 180}ms`,
                      }}
                      className={cn(
                        "pointer-events-none absolute inset-y-0 left-0 transition-all duration-1000 ease-out",
                        creator.rank === 1
                          ? "bg-[#06D6A0]/15"
                          : creator.rank === 2
                            ? "bg-[#2E6F73]/28"
                            : "bg-white/8",
                      )}
                    />

                    <div className="relative flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            "grid size-8 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold tabular-nums",
                            creator.rank === 1
                              ? "bg-[#06D6A0] text-[#0A0F14]"
                              : creator.rank === 2
                                ? "bg-[#EADCC8] text-[#0F3D3E]"
                                : creator.rank === 3
                                  ? "bg-[#C6601F] text-white"
                                  : "bg-white/15 text-[#F6F1E9]",
                          )}
                        >
                          #{creator.rank}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-white">
                              {creator.displayName}
                            </span>
                            {creator.rank === 1 && (
                              <Flame className="size-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-white/70">
                            {creator.clipCount} {creator.clipCount === 1 ? "clip" : "clips"}
                            {creator.platforms.length > 0
                              ? ` · ${creator.platforms.map((p) => platformLabel[p]).join(", ")}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="flex items-center justify-end gap-1 font-mono text-sm font-bold tabular-nums text-[#06D6A0]">
                          <Eye className="size-3.5 text-white/60" aria-hidden="true" />
                          <AnimatedCounter target={creator.totalViews} active={visible} />
                        </p>
                        {creator.earnedSantim > 0 && (
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-white/70">
                            {formatEtb(creator.earnedSantim)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );

                return (
                  <li key={creator.userId}>
                    {creator.portfolioHandle ? (
                      <Link
                        href={`/u/${encodeURIComponent(creator.portfolioHandle)}`}
                        className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6601F]"
                      >
                        {rowContent}
                      </Link>
                    ) : (
                      rowContent
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

