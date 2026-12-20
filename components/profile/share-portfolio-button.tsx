"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  drawCreatorShareCard,
  type CreatorCardStat,
  type ShareCardFormat,
  type ShareCardTheme,
} from "@/lib/share/canvas-cards";
import { cn, formatEtb } from "@/lib/utils";

const THEME_OPTIONS: { id: ShareCardTheme; label: string; swatchClass: string }[] = [
  { id: "teal", label: "Teal", swatchClass: "bg-[#0F3D3E]" },
  { id: "obsidian", label: "Dark", swatchClass: "bg-[#0A0F14]" },
  { id: "terracotta", label: "Terracotta", swatchClass: "bg-[#8C3F11]" },
  { id: "cream", label: "Cream", swatchClass: "bg-[#F1E8DA] border border-[#D8CEBD]" },
];

function getInitials(name: string): string {
  const cleaned = name.replace(/^@/, "").trim();
  const parts = cleaned.split(/[\s_.-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase() || "EC";
}

function formatCompact(views: number): string {
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (views >= 10_000) return `${(views / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return views.toLocaleString("en-US");
}

function formatPlatformLabel(platform: string): string {
  if (platform === "TIKTOK") return "TikTok";
  if (platform === "INSTAGRAM") return "Instagram";
  if (platform === "YOUTUBE") return "YouTube";
  return platform;
}

export function SharePortfolioButton({
  displayName,
  handle,
  totalViews,
  settledClips,
  platforms = [],
  earnedSantim = 0,
  canShowEarnings = false,
  portfolioPath,
  label = "Share card",
  className,
}: {
  displayName: string;
  handle: string;
  totalViews: number;
  settledClips: number;
  platforms?: string[];
  earnedSantim?: number;
  canShowEarnings?: boolean;
  portfolioPath?: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<ShareCardFormat>("square");
  const [theme, setTheme] = useState<ShareCardTheme>("teal");
  const [showEarnings, setShowEarnings] = useState(false);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const hasEarnings = canShowEarnings && earnedSantim > 0;
  const formattedViews = formatCompact(totalViews);
  const formattedEarned = formatEtb(earnedSantim);

  const headline =
    showEarnings && hasEarnings
      ? "I made this much on Eyetaye"
      : "My verified reach on Eyetaye";

  const spotlight =
    showEarnings && hasEarnings ? formattedEarned : `${formattedViews} views`;

  const stats: CreatorCardStat[] = useMemo(() => {
    const list: CreatorCardStat[] = [
      { label: "Verified Views", value: formattedViews },
      { label: "Settled Clips", value: String(settledClips) },
    ];
    if (showEarnings && hasEarnings) {
      list.push({
        label: "Earned",
        value: formattedEarned,
        highlight: true,
      });
    }
    return list;
  }, [formattedViews, settledClips, showEarnings, hasEarnings, formattedEarned]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    drawCreatorShareCard(canvasRef.current, format, {
      theme,
      badgeText: "VERIFIED CREATOR",
      initials: getInitials(displayName),
      displayName,
      handle,
      headline,
      tagline: spotlight,
      stats,
      platforms: Array.from(new Set(platforms.map(formatPlatformLabel))),
      footerLeft: "Clip. Get verified. Earn.",
      footerRight: "eyetaye.com",
    });
  }, [open, format, theme, displayName, handle, headline, spotlight, stats, platforms]);

  function getProfileUrl() {
    if (typeof window === "undefined") return "";
    if (portfolioPath) return `${window.location.origin}${portfolioPath}`;
    return window.location.href;
  }

  async function handleCopyLink() {
    const url = getProfileUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Portfolio link copied!");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link.");
    }
  }

  async function handleDownload() {
    if (!canvasRef.current) return;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvasRef.current?.toBlob((b) => resolve(b), "image/png"),
    );
    if (!blob) return;
    const safeSlug = handle.replace(/^@/, "").replace(/[^a-z0-9_-]/gi, "-") || "creator";
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `eyetaye-${safeSlug}-${format}.png`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Share card downloaded");
  }

  async function handleShare() {
    if (!canvasRef.current) return;
    const shareUrl = getProfileUrl();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvasRef.current?.toBlob((b) => resolve(b), "image/png"),
    );
    const shareText = `${headline}: ${spotlight}`;
    if (blob) {
      const safeSlug = handle.replace(/^@/, "").replace(/[^a-z0-9_-]/gi, "-") || "creator";
      const file = new File([blob], `eyetaye-${safeSlug}-${format}.png`, { type: "image/png" });
      if ("share" in navigator && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            title: `${displayName} — Eyetaye`,
            text: `${shareText} ${shareUrl}`.trim(),
            url: shareUrl,
            files: [file],
          });
          return;
        } catch (err) {
          if ((err as Error).name === "AbortError") return;
        }
      }
    }
    if ("share" in navigator && shareUrl) {
      try {
        await navigator.share({
          title: `${displayName} — Eyetaye`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    await handleDownload();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          className={
            className ??
            "h-9 gap-1.5 rounded-full bg-white px-4 text-xs font-bold text-[#0F3D3E] hover:bg-white/90"
          }
        >
          <Share2 className="size-3.5 shrink-0" aria-hidden="true" />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-surface-border bg-surface p-4 text-copy-primary sm:max-w-md sm:p-5">
        <DialogHeader>
          <DialogTitle>Share creator card</DialogTitle>
          <DialogDescription>
            Pick a style and share your card on social media.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant={format === "square" ? "default" : "outline"}
              size="sm"
              onClick={() => setFormat("square")}
              className="h-8 rounded-lg text-xs"
            >
              Square (1:1)
            </Button>
            <Button
              type="button"
              variant={format === "story" ? "default" : "outline"}
              size="sm"
              onClick={() => setFormat("story")}
              className="h-8 rounded-lg text-xs"
            >
              Story (9:16)
            </Button>
          </div>

          {hasEarnings && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-surface-border bg-base px-2.5 py-1.5 text-xs font-semibold text-copy-primary">
              <input
                type="checkbox"
                checked={showEarnings}
                onChange={(e) => setShowEarnings(e.target.checked)}
                className="size-3.5 accent-brand"
              />
              Show earnings
            </label>
          )}
        </div>

        <div className="flex justify-center rounded-xl border border-surface-border bg-base p-2.5">
          <canvas ref={canvasRef} className="max-h-72 w-auto rounded-lg shadow-sm" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-copy-secondary">Background</span>
          <div className="flex items-center gap-2" role="radiogroup" aria-label="Card background theme">
            {THEME_OPTIONS.map((option) => {
              const active = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={option.label}
                  title={option.label}
                  onClick={() => setTheme(option.id)}
                  className={cn(
                    "grid size-8 place-items-center rounded-full transition-transform active:scale-95",
                    option.swatchClass,
                    active && "ring-2 ring-brand ring-offset-2 ring-offset-surface",
                  )}
                >
                  {active && (
                    <Check
                      className={cn(
                        "size-3.5",
                        option.id === "cream" ? "text-[#0F3D3E]" : "text-white",
                      )}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={handleCopyLink}
            className="gap-1.5 rounded-xl px-2 text-xs sm:text-sm"
          >
            {copied ? (
              <Check className="size-3.5 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{copied ? "Copied" : "Copy link"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleDownload}
            className="gap-1.5 rounded-xl px-2 text-xs sm:text-sm"
          >
            <Download className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Download</span>
          </Button>
          <Button
            type="button"
            onClick={handleShare}
            className="gap-1.5 rounded-xl bg-brand px-2 text-xs text-on-brand hover:bg-brand-hover sm:text-sm"
          >
            <Share2 className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Share</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
