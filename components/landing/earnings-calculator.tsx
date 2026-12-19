"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const rateOptions = [
  { id: "clipping", label: "Clipping", cpmEtb: 30 },
  { id: "music", label: "Music", cpmEtb: 35 },
  { id: "ugc", label: "UGC", cpmEtb: 45 },
] as const;

export function EarningsCalculator() {
  const [viewsK, setViewsK] = useState(120);
  const [selectedRateId, setSelectedRateId] = useState<(typeof rateOptions)[number]["id"]>("music");

  const activeRate = rateOptions.find((r) => r.id === selectedRateId) ?? rateOptions[1];
  const estimatedEtb = Math.round(viewsK * activeRate.cpmEtb);

  function formatViewsLabel(k: number) {
    if (k >= 1000) return `${(k / 1000).toFixed(k % 1000 === 0 ? 0 : 1)}M`;
    return `${k}K`;
  }

  return (
    <section
      aria-labelledby="earnings-calculator-heading"
      className="mx-auto max-w-[82rem] px-[clamp(1rem,4vw,3.5rem)] py-10 sm:py-16"
    >
      <div className="relative overflow-hidden rounded-[2rem] border border-[#233B3F] bg-[#0F3D3E] p-6 text-[#F6F1E9] shadow-xl sm:p-10 lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-[#C6601F]/28 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 size-72 rounded-full bg-[#06D6A0]/18 blur-3xl"
        />

        <div className="relative grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#EADCC8]/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-[#EADCC8]">
              <Calculator className="size-3.5 text-[#06D6A0]" aria-hidden="true" />
              Illustrative ETB estimator
            </div>

            <h2
              id="earnings-calculator-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
            >
              See what your views can earn.
            </h2>
            <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-[#EADCC8]/85 sm:text-base">
              Slide to estimate earnings from platform-verified views before joining a campaign.
            </p>

            {/* Rate Selector */}
            <div className="mt-7 flex flex-wrap gap-2">
              {rateOptions.map((option) => {
                const active = option.id === selectedRateId;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSelectedRateId(option.id)}
                    className={cn(
                      "rounded-full px-4 py-2 text-xs font-bold transition-all",
                      active
                        ? "bg-[#C6601F] text-white shadow-sm"
                        : "border border-white/20 bg-white/8 text-[#EADCC8] hover:bg-white/16",
                    )}
                  >
                    {option.label} · {option.cpmEtb} ETB / 1K
                  </button>
                );
              })}
            </div>

            {/* Range Slider */}
            <div className="mt-8">
              <div className="flex items-baseline justify-between gap-4">
                <label
                  htmlFor="ey-views-slider"
                  className="text-xs font-semibold uppercase tracking-wider text-[#EADCC8]/80"
                >
                  Verified Views
                </label>
                <span className="text-2xl font-extrabold tabular-nums text-white">
                  {formatViewsLabel(viewsK)}
                </span>
              </div>

              <input
                id="ey-views-slider"
                type="range"
                min={10}
                max={1000}
                step={10}
                value={viewsK}
                onChange={(e) => setViewsK(Number(e.target.value))}
                className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-white/20 accent-[#C6601F]"
              />
              <div className="mt-2 flex justify-between text-[11px] font-medium tabular-nums text-[#EADCC8]/65">
                <span>10K</span>
                <span>250K</span>
                <span>500K</span>
                <span>750K</span>
                <span>1M</span>
              </div>
            </div>
          </div>

          {/* Payout Readout Card */}
          <div className="flex flex-col justify-between rounded-3xl border border-white/15 bg-[#0A0F14]/55 p-6 backdrop-blur-md sm:p-8">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5EF2C8]">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Estimated creator payout
              </span>
              <p className="mt-3 text-4xl font-extrabold tracking-tight tabular-nums text-white sm:text-5xl">
                {estimatedEtb.toLocaleString("en-US")}
                <span className="ml-2 text-xl font-bold text-[#06D6A0]">ETB</span>
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#EADCC8]/75">
                Based on {activeRate.cpmEtb} ETB per 1,000 verified views. Actual earnings depend on
                each campaign&apos;s rate, caps, and verified platform data at campaign close.
              </p>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/sign-up"
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#C6601F] px-5 text-sm font-bold text-white transition-all hover:bg-[#A84F16]"
              >
                Start earning
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/discover"
                className="inline-flex h-11 items-center justify-center rounded-full border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                Browse
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

