"use client";

import { useEffect, useRef, useState } from "react";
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
import { drawMilestoneShareCard, type ShareCardFormat } from "@/lib/share/canvas-cards";

export function SharePortfolioButton({
  displayName,
  handle,
  totalViews,
  settledClips,
  platformCount,
  className,
}: {
  displayName: string;
  handle: string;
  totalViews: number;
  settledClips: number;
  platformCount: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<ShareCardFormat>("square");
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const viewsLabel = `${totalViews.toLocaleString("en-US")}`;
    const clipsLabel = `${settledClips} settled ${settledClips === 1 ? "clip" : "clips"}`;
    const channelsLabel =
      platformCount > 0
        ? ` · ${platformCount} ${platformCount === 1 ? "channel" : "channels"}`
        : "";
    drawMilestoneShareCard(canvasRef.current, format, {
      badgeText: "VERIFIED CREATOR",
      headline: viewsLabel,
      subheadline: `VERIFIED VIEWS · ${clipsLabel.toUpperCase()}`,
      metaLine: `${displayName} (${handle})${channelsLabel}`.slice(0, 48),
      footerNote: "eyetaye.com",
    });
  }, [open, format, displayName, handle, totalViews, settledClips, platformCount]);

  function getProfileUrl() {
    if (typeof window === "undefined") return "";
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
    if (blob) {
      const safeSlug = handle.replace(/^@/, "").replace(/[^a-z0-9_-]/gi, "-") || "creator";
      const file = new File([blob], `eyetaye-${safeSlug}-${format}.png`, { type: "image/png" });
      if ("share" in navigator && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            title: `${displayName} — Verified Eyetaye Creator`,
            text: `${totalViews.toLocaleString("en-US")} verified views across ${settledClips} settled clips on Eyetaye.`,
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
          title: `${displayName} — Verified Eyetaye Creator`,
          text: `${totalViews.toLocaleString("en-US")} verified views on Eyetaye.`,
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
          <Share2 className="size-3.5" aria-hidden="true" />
          Share card
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-surface-border bg-surface p-5 text-copy-primary sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share creator portfolio</DialogTitle>
          <DialogDescription>
            Download a social-ready card or copy your portfolio link.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          <Button
            type="button"
            variant={format === "square" ? "default" : "outline"}
            size="sm"
            onClick={() => setFormat("square")}
          >
            Square (1:1)
          </Button>
          <Button
            type="button"
            variant={format === "story" ? "default" : "outline"}
            size="sm"
            onClick={() => setFormat("story")}
          >
            Story (9:16)
          </Button>
        </div>

        <div className="flex justify-center rounded-xl border border-surface-border bg-base p-3">
          <canvas ref={canvasRef} className="max-h-72 w-auto rounded-lg" />
        </div>

        <div className="grid grid-cols-3 gap-2">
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

