// Client share button for copying or sharing a campaign URL with optional creator referral attribution.
"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

export function ShareCampaignButton({
  campaignId,
  campaignTitle,
  referralCode,
}: {
  campaignId: string;
  campaignTitle: string;
  referralCode: string | null;
}) {
  const [copied, setCopied] = useState(false);

  function buildShareUrl(): string {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = new URL(`/campaigns/${encodeURIComponent(campaignId)}`, origin || "https://Eyetaye.com");
    if (referralCode) {
      url.searchParams.set("ref", referralCode);
    }
    return url.toString();
  }

  async function handleShare() {
    const shareUrl = buildShareUrl();
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: `${campaignTitle} | Eyetaye`,
          text: referralCode
            ? `Earn ETB creating for "${campaignTitle}" on Eyetaye:`
            : `Check out "${campaignTitle}" on Eyetaye:`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-surface-border bg-surface px-4 text-sm font-semibold text-copy-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {copied ? (
        <>
          <Check className="size-4 text-success" aria-hidden="true" />
          {referralCode ? "Referral link copied" : "Link copied"}
        </>
      ) : (
        <>
          <Share2 className="size-4" aria-hidden="true" />
          {referralCode ? "Share & invite friends" : "Share campaign"}
        </>
      )}
    </button>
  );
}

