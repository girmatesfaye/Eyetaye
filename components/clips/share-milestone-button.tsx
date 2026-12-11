// Client modal for generating and sharing 9:16 Story or 1:1 Square view-milestone cards.
"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Share2, Sparkles } from "lucide-react";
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

export function ShareMilestoneButton({
  campaignTitle,
  platform,
  views,
}: {
  campaignTitle: string;
  platform: string;
  views: number;
}) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<ShareCardFormat>("story");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const milestoneLabel =
    views >= 100_000
      ? "100K+ VIEWS"
      : views >= 50_000
        ? "50K+ VIEWS"
        : "10K+ VIEWS";

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    drawMilestoneShareCard(canvasRef.current, format, {
      badgeText: "VERIFIED CLIP",
      headline: `${views.toLocaleString("en-US")}`,
      subheadline: `${milestoneLabel} ON ${platform}`,
      metaLine: campaignTitle.slice(0, 44),
      footerNote: "Verified on Eyetaye · Eyetaye.com",
    });
  }, [open, format, views, milestoneLabel, platform, campaignTitle]);

  async function handleDownload() {
    if (!canvasRef.current) return;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvasRef.current?.toBlob((b) => resolve(b), "image/png"),
    );
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Eyetaye-milestone-${format}.png`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Milestone card downloaded");
  }

  async function handleShare() {
    if (!canvasRef.current) return;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvasRef.current?.toBlob((b) => resolve(b), "image/png"),
    );
    if (!blob) return;
    const file = new File([blob], `Eyetaye-milestone-${format}.png`, { type: "image/png" });
    if ("share" in navigator && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: `${views.toLocaleString("en-US")} verified views on Eyetaye`,
          files: [file],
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
        <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 rounded-lg border-brand/40 text-xs font-semibold text-brand hover:bg-brand-dim">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Share milestone
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-surface-border bg-surface p-5 text-copy-primary sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share View Milestone</DialogTitle>
          <DialogDescription>Download or share your verified clip milestone card.</DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          <Button type="button" variant={format === "story" ? "default" : "outline"} size="sm" onClick={() => setFormat("story")}>
            Story (9:16)
          </Button>
          <Button type="button" variant={format === "square" ? "default" : "outline"} size="sm" onClick={() => setFormat("square")}>
            Square (1:1)
          </Button>
        </div>

        <div className="flex justify-center rounded-xl border border-surface-border bg-base p-3">
          <canvas ref={canvasRef} className="max-h-80 w-auto rounded-lg" />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={handleDownload} className="gap-2 rounded-xl">
            <Download className="size-4" aria-hidden="true" />
            Download
          </Button>
          <Button type="button" onClick={handleShare} className="gap-2 rounded-xl bg-brand text-on-brand hover:bg-brand-hover">
            <Share2 className="size-4" aria-hidden="true" />
            Share
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

