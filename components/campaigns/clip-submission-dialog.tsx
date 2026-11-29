"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Send } from "lucide-react";
import type { SocialPlatform } from "@prisma/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface LinkedAccount {
  id: string;
  platform: SocialPlatform;
  handle: string;
}

function detectPlatform(value: string): SocialPlatform | null {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if ((host === "tiktok.com" || host.endsWith(".tiktok.com")) && /\/video\/[0-9]+/.test(url.pathname)) return "TIKTOK";
    if ((host === "instagram.com" || host.endsWith(".instagram.com")) && /^\/(?:reel|reels)\/[A-Za-z0-9_-]+/.test(url.pathname)) return "INSTAGRAM";
    if ((host === "youtu.be" && /^\/[A-Za-z0-9_-]+/.test(url.pathname)) || ((host === "youtube.com" || host.endsWith(".youtube.com")) && /^\/shorts\/[A-Za-z0-9_-]+/.test(url.pathname))) return "YOUTUBE";
    return null;
  } catch {
    return null;
  }
}

function platformLabel(platform: SocialPlatform) {
  return platform === "TIKTOK" ? "TikTok" : platform === "INSTAGRAM" ? "Instagram Reels" : "YouTube Shorts";
}

export function ClipSubmissionDialog({
  campaignId,
  accounts,
  hasTelebirrPhone,
  canSubmit,
}: {
  campaignId: string;
  accounts: LinkedAccount[];
  hasTelebirrPhone: boolean;
  canSubmit: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [postUrl, setPostUrl] = useState("");
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detectedPlatform = detectPlatform(postUrl);
  const matchingAccounts = detectedPlatform ? accounts.filter((account) => account.platform === detectedPlatform) : [];
  const selectedAccount = matchingAccounts.find((account) => account.id === selectedAccountId) ?? matchingAccounts[0];
  const canSend = canSubmit && Boolean(postUrl && detectedPlatform && selectedAccount && hasTelebirrPhone) && !isSubmitting;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAccount || !detectedPlatform || !canSubmit) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/campaigns/${encodeURIComponent(campaignId)}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postUrl, socialAccountId: selectedAccount.id }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "The post could not be submitted.");
        return;
      }
      setOpen(false);
      router.push("/clips");
      router.refresh();
    } catch {
      setError("The submission service is unavailable. Try again shortly.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" disabled={!canSubmit} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50">
          Submit clip <Send className="size-4" aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-surface-border bg-surface p-5 text-copy-primary sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-copy-primary">Submit a clip</DialogTitle>
          <DialogDescription className="text-sm leading-6 text-copy-secondary">
            Submit a public post published within the last 24 hours. Views are recorded now as the baseline.
          </DialogDescription>
        </DialogHeader>

        <ul className="space-y-2 border-y border-surface-border py-3 text-sm">
          <li className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-copy-secondary">
              {accounts.length > 0 ? <CheckCircle2 className="size-4 text-success" aria-hidden="true" /> : <AlertCircle className="size-4 text-warning" aria-hidden="true" />}
              Social account
            </span>
            {accounts.length > 0 ? <span className="text-copy-muted">Connected</span> : <Link className="font-semibold text-brand hover:underline" href="/profile">Connect in profile</Link>}
          </li>
          <li className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-copy-secondary">
              {hasTelebirrPhone ? <CheckCircle2 className="size-4 text-success" aria-hidden="true" /> : <AlertCircle className="size-4 text-warning" aria-hidden="true" />}
              Telebirr phone
            </span>
            {hasTelebirrPhone ? <span className="text-copy-muted">Added</span> : <Link className="font-semibold text-brand hover:underline" href="/profile">Add in profile</Link>}
          </li>
        </ul>

        <form className="space-y-4" onSubmit={submit}>
          <label className="block space-y-1.5 text-sm font-semibold text-copy-primary">
            Post URL
            <input
              required
              type="url"
              value={postUrl}
              onChange={(event) => setPostUrl(event.target.value)}
              placeholder="https://www.tiktok.com/@you/video/..."
              className="min-h-11 w-full rounded-xl border border-surface-border bg-base px-3 text-sm font-normal text-copy-primary outline-none placeholder:text-copy-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className="block text-sm font-semibold text-copy-primary">Detected platform</span>
              <div className="flex min-h-11 items-center rounded-xl border border-surface-border bg-base px-3 text-sm text-copy-secondary">
                {detectedPlatform ? platformLabel(detectedPlatform) : "Paste a supported post URL"}
              </div>
            </div>
            <label className="block space-y-1.5 text-sm font-semibold text-copy-primary">
              Linked account
              <select
                value={selectedAccount?.id ?? ""}
                onChange={(event) => setSelectedAccountId(event.target.value)}
                disabled={!detectedPlatform || matchingAccounts.length === 0}
                className="min-h-11 w-full rounded-xl border border-surface-border bg-base px-3 text-sm font-normal text-copy-primary outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30 disabled:opacity-60"
              >
                <option value="">{detectedPlatform ? "No matching account" : "Detect platform first"}</option>
                {matchingAccounts.map((account) => <option key={account.id} value={account.id}>{platformLabel(account.platform)} · {account.handle}</option>)}
              </select>
            </label>
          </div>

          {detectedPlatform && matchingAccounts.length === 0 && (
            <p className="text-sm text-warning">Connect a {platformLabel(detectedPlatform)} account before submitting.</p>
          )}
          {error && <p role="alert" className="rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
          {!canSubmit && <p className="text-sm text-warning">This campaign is no longer accepting submissions.</p>}

          <button type="submit" disabled={!canSend} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50">
            {isSubmitting ? "Verifying post…" : "Verify and submit"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}