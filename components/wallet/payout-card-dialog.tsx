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
} from "@/components/ui/dialog";
import type { WalletWithdrawalItem } from "@/lib/ledger/wallet";
import { formatEtb } from "@/lib/utils";

type CardFormat = "story" | "square";

interface PayoutCardDialogProps {
  withdrawal: WalletWithdrawalItem | null;
  publicHandle: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawPayoutCardCanvas(
  canvas: HTMLCanvasElement,
  format: CardFormat,
  amountText: string,
  paidDateText: string,
  publicHandle: string | null,
) {
  const width = 1080;
  const height = format === "story" ? 1920 : 1080;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Black background with subtle Coolors green radial glow
  ctx.fillStyle = "#0A0A0A";
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.34,
    60,
    width * 0.5,
    height * 0.34,
    width * 0.85,
  );
  glow.addColorStop(0, "rgba(167, 201, 87, 0.22)");
  glow.addColorStop(0.55, "rgba(106, 153, 78, 0.1)");
  glow.addColorStop(1, "rgba(10, 10, 10, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid lines
  ctx.strokeStyle = "rgba(167, 201, 87, 0.08)";
  ctx.lineWidth = 2;
  const step = 120;
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Outer Hunter Green frame
  const pad = 64;
  drawRoundedRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 48);
  ctx.fillStyle = "rgba(18, 20, 18, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "#386641";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top bar: KlipET logo mark + Verified Payout pill
  const topY = format === "story" ? 156 : 132;
  const leftX = 128;

  drawRoundedRect(ctx, leftX, topY, 84, 84, 22);
  ctx.fillStyle = "#6A994E";
  ctx.fill();

  // Play/Clip glyph inside logo mark
  ctx.fillStyle = "#F2E8CF";
  ctx.beginPath();
  ctx.moveTo(leftX + 33, topY + 25);
  ctx.lineTo(leftX + 59, topY + 42);
  ctx.lineTo(leftX + 33, topY + 59);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#F2E8CF";
  ctx.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillText("KlipET", leftX + 108, topY + 44);

  // Verified Payout badge on top right
  const badgeW = 286;
  const badgeH = 56;
  const badgeX = width - 128 - badgeW;
  const badgeY = topY + 14;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 28);
  ctx.fillStyle = "rgba(167, 201, 87, 0.16)";
  ctx.fill();
  ctx.strokeStyle = "#A7C957";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Checkmark circle
  ctx.beginPath();
  ctx.arc(badgeX + 32, badgeY + 28, 12, 0, Math.PI * 2);
  ctx.fillStyle = "#A7C957";
  ctx.fill();
  ctx.strokeStyle = "#0A0A0A";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(badgeX + 26, badgeY + 28);
  ctx.lineTo(badgeX + 30, badgeY + 33);
  ctx.lineTo(badgeX + 38, badgeY + 23);
  ctx.stroke();

  ctx.fillStyle = "#F2E8CF";
  ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText("Verified Payout", badgeX + 56, badgeY + 29);

  // Centerpiece payout card
  const centerY = format === "story" ? height * 0.45 : height * 0.5;
  const heroBoxW = width - 256;
  const heroBoxH = format === "story" ? 540 : 410;
  const heroBoxX = 128;
  const heroBoxY = centerY - heroBoxH / 2;

  drawRoundedRect(ctx, heroBoxX, heroBoxY, heroBoxW, heroBoxH, 40);
  ctx.fillStyle = "#F2E8CF";
  ctx.fill();

  // "Cashed out" label
  ctx.textAlign = "center";
  ctx.fillStyle = "#386641";
  ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText("Cashed out via Telebirr", width / 2, heroBoxY + (format === "story" ? 115 : 88));

  // Big ETB amount
  ctx.fillStyle = "#1B2E1E";
  const fontSize = amountText.length > 11 ? 82 : 104;
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.fillText(amountText, width / 2, heroBoxY + (format === "story" ? 255 : 200));

  // Divider inside cream card
  ctx.strokeStyle = "#DED3B8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(heroBoxX + 72, heroBoxY + heroBoxH - 138);
  ctx.lineTo(heroBoxX + heroBoxW - 72, heroBoxY + heroBoxH - 138);
  ctx.stroke();

  // Paid date + optional public handle (never PII)
  ctx.fillStyle = "#386641";
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  const metaLine = publicHandle ? `${publicHandle}  •  Paid ${paidDateText}` : `Paid ${paidDateText}`;
  ctx.fillText(metaLine, width / 2, heroBoxY + heroBoxH - 72);

  // Bottom tagline
  const footerY = height - (format === "story" ? 168 : 124);
  ctx.fillStyle = "#A7C957";
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText("Clip. Post. Earn Verified ETB.", width / 2, footerY);

  ctx.textAlign = "left";
}

export function PayoutCardDialog({
  withdrawal,
  publicHandle,
  open,
  onOpenChange,
}: PayoutCardDialogProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [format, setFormat] = useState<CardFormat>("story");
  const [sharing, setSharing] = useState(false);

  const amountText = withdrawal ? formatEtb(withdrawal.amountSantim) : "0 ETB";
  const paidDateText = withdrawal
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(withdrawal.processedAt ?? withdrawal.createdAt))
    : "";

  useEffect(() => {
    if (!open || !withdrawal || !canvasRef.current) return;
    drawPayoutCardCanvas(
      canvasRef.current,
      format,
      amountText,
      paidDateText,
      publicHandle,
    );
  }, [open, withdrawal, format, amountText, paidDateText, publicHandle]);

  async function getCanvasBlob(): Promise<Blob | null> {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  }

  async function handleDownload() {
    const blob = await getCanvasBlob();
    if (!blob || !withdrawal) {
      toast.error("Could not generate payout card image.");
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `klipet-payout-${withdrawal.amountSantim / 100}etb.png`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Payout card PNG downloaded.");
  }

  async function handleShare() {
    if (!withdrawal) return;
    setSharing(true);
    try {
      const shareText = `Cashed out ${amountText} via Telebirr on KlipET!`;
      const blob = await getCanvasBlob();

      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        if (blob) {
          const file = new File(
            [blob],
            `klipet-payout-${withdrawal.amountSantim / 100}etb.png`,
            { type: "image/png" },
          );
          if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: "KlipET Payout",
              text: shareText,
              files: [file],
            });
            return;
          }
        }
        await navigator.share({
          title: "KlipET Payout",
          text: shareText,
        });
        return;
      }

      await handleDownload();
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
      toast.error("Could not open share sheet. Try downloading the PNG instead.");
    } finally {
      setSharing(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-3xl border-surface-border bg-surface p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-copy-primary">
            <Sparkles className="h-5 w-5 text-brand" aria-hidden="true" />
            Share Payout Card
          </DialogTitle>
          <DialogDescription className="text-sm text-copy-secondary">
            Zero private details included. Ready for TikTok, Instagram Stories, and Telegram.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-2">
          <Button
            type="button"
            variant={format === "story" ? "default" : "outline"}
            size="sm"
            className="rounded-xl"
            onClick={() => setFormat("story")}
          >
            9:16 Story
          </Button>
          <Button
            type="button"
            variant={format === "square" ? "default" : "outline"}
            size="sm"
            className="rounded-xl"
            onClick={() => setFormat("square")}
          >
            1:1 Square
          </Button>
        </div>

        <div className="flex justify-center rounded-2xl border border-border-subtle bg-base p-3">
          <canvas
            ref={canvasRef}
            className={
              format === "story"
                ? "max-h-[380px] w-auto rounded-xl shadow-sm"
                : "max-h-[320px] w-auto rounded-xl shadow-sm"
            }
            aria-label={`KlipET payout card showing ${amountText}`}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-xl"
            onClick={handleDownload}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download PNG
          </Button>
          <Button
            type="button"
            className="min-h-11 rounded-xl"
            disabled={sharing}
            onClick={handleShare}
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {sharing ? "Sharing..." : "Share"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
