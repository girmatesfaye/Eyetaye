"use client";

import Link from "next/link";
import { Check, Eye } from "lucide-react";
import { EyetayeLogo } from "@/components/brand/eyetaye-logo";

interface ReelTile {
  id: string;
  poster: string;
  views: string;
  earned: string;
  label: string;
}

const leftColumnReels: ReelTile[] = [
  { id: "l1", poster: "/video/posters/courtside.jpg", views: "312K", earned: "+9,360 ETB", label: "Courtside" },
  { id: "l2", poster: "/video/posters/stage.jpg", views: "218K", earned: "+6,540 ETB", label: "On stage" },
  { id: "l3", poster: "/video/posters/jersey.jpg", views: "162K", earned: "+4,860 ETB", label: "Game day" },
];

const rightColumnReels: ReelTile[] = [
  { id: "r1", poster: "/video/posters/stage.jpg", views: "145K", earned: "+4,350 ETB", label: "Music drop" },
  { id: "r2", poster: "/video/posters/jersey.jpg", views: "119K", earned: "+3,570 ETB", label: "Streetwear" },
  { id: "r3", poster: "/video/posters/courtside.jpg", views: "284K", earned: "+8,520 ETB", label: "Highlights" },
];

function ReelTileCard({ tile }: { tile: ReelTile }) {
  return (
    <div className="relative aspect-[9/14.5] w-full overflow-hidden rounded-2xl border border-white/12 bg-[#0A0F14] shadow-lg">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={tile.poster}
        alt=""
        aria-hidden="true"
        className="size-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0A0F14]/55 via-transparent to-[#0A0F14]/70" />

      {/* Glass stat pill */}
      <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-1 rounded-xl border border-white/18 bg-[#0A0F14]/55 px-2.5 py-1.5 backdrop-blur-md">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold tabular-nums text-[#F6F1E9]">
          <Eye className="size-3" aria-hidden="true" />
          {tile.views}
        </span>
        <span className="rounded-full border border-[#06D6A0]/45 bg-[#06D6A0]/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#5EF2C8]">
          {tile.earned}
        </span>
      </div>

      <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#0A0F14]/60 px-2.5 py-0.5 text-[10px] font-semibold text-[#EADCC8] backdrop-blur-sm">
        {tile.label}
      </span>
    </div>
  );
}

export function AuthReelsPanel({
  badge,
  title,
  accent,
  description,
  features,
  footerText,
  footerLinkLabel,
  footerLinkHref,
  showLegal = false,
}: {
  badge: string;
  title: string;
  accent: string;
  description: string;
  features?: string[];
  footerText: string;
  footerLinkLabel: string;
  footerLinkHref: string;
  showLegal?: boolean;
}) {
  return (
    <aside className="relative hidden w-[54%] overflow-hidden bg-[#0F3D3E] text-[#F6F1E9] lg:sticky lg:top-0 lg:flex lg:h-screen">
      {/* Ambient glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 size-80 rounded-full bg-[#C6601F]/28 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-0 size-80 rounded-full bg-[#06D6A0]/16 blur-3xl"
      />

      {/* Left copy column — 100% readable, zero overlap */}
      <div className="relative z-10 flex w-[52%] flex-col justify-between p-10 xl:p-12">
        {/* Top Logo */}
        <div>
          <Link href="/" className="inline-flex items-center">
            <EyetayeLogo variant="light" showAmharic />
          </Link>
        </div>

        {/* Copy */}
        <div className="max-w-xs space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#EADCC8]/25 bg-white/10 px-3 py-1 text-xs font-semibold text-[#EADCC8] backdrop-blur-sm">
            <span className="size-1.5 rounded-full bg-[#06D6A0]" aria-hidden="true" />
            {badge}
          </span>

          <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white">
            {title}
            <br />
            <span className="text-[#E88B4D]">{accent}</span>
          </h1>

          <p className="text-sm leading-relaxed text-[#EADCC8]/88 sm:text-[0.95rem]">
            {description}
          </p>

          {features && features.length > 0 && (
            <ul className="space-y-2.5 pt-2">
              {features.map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-sm text-[#F6F1E9]/92">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#06D6A0]/20 text-[#5EF2C8]">
                    <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Bottom Footer */}
        <div className="space-y-2 text-xs text-[#EADCC8]/80">
          <p>
            {footerText}{" "}
            <Link
              href={footerLinkHref}
              className="font-semibold text-white underline-offset-4 hover:text-[#5EF2C8] hover:underline"
            >
              {footerLinkLabel}
            </Link>
          </p>
          {showLegal && (
            <p className="text-[#EADCC8]/65">
              By signing up, you agree to our{" "}
              <Link href="/terms" className="text-[#EADCC8] underline-offset-4 hover:underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-[#EADCC8] underline-offset-4 hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          )}
        </div>
      </div>

      {/* Right reel showcase column — both columns scrolling UP unobstructed */}
      <div
        aria-hidden="true"
        className="ey-auth-reels-wrap relative z-10 flex w-[48%] gap-3 overflow-hidden pr-5 xl:gap-3.5 xl:pr-7"
      >
        <div className="ey-auth-reel-col flex-1">
          <div className="ey-auth-reel-track ey-auth-reel-up flex flex-col gap-3 xl:gap-3.5">
            {[...leftColumnReels, ...leftColumnReels].map((tile, idx) => (
              <ReelTileCard key={`${tile.id}-${idx}`} tile={tile} />
            ))}
          </div>
        </div>
        <div className="ey-auth-reel-col flex-1 pt-12">
          <div className="ey-auth-reel-track ey-auth-reel-up-slow flex flex-col gap-3 xl:gap-3.5">
            {[...rightColumnReels, ...rightColumnReels].map((tile, idx) => (
              <ReelTileCard key={`${tile.id}-${idx}`} tile={tile} />
            ))}
          </div>
        </div>

        {/* Clean top & bottom fade masks */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-[#0F3D3E] to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-[#0F3D3E] to-transparent" />
      </div>
    </aside>
  );
}

