// Guided clip submission modal with prerequisite onboarding checklist and live preflight checks.
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Send, XCircle } from "lucide-react";
import { Loading } from "@/components/ui/loading";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

interface PreflightCheck {
  key: "format" | "eligibility" | "rules";
  label: string;
  passed: boolean;
  detail: string;
}

interface PreflightResult {
  ready: boolean;
  passedCount: number;
  totalCount: number;
  moderationMode: "MANUAL" | "AUTO";
  checks: PreflightCheck[];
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

function isTikTokShortLink(value: string): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === "vm.tiktok.com" || host === "vt.tiktok.com";
  } catch {
    return false;
  }
}

export function ClipSubmissionDialog({
  campaignId,
  accounts,
  canSubmit,
  fundingMode = "PREPAID",
  requiresBioLink = false,
  bioLinkUrl = null,
}: {
  campaignId: string;
  accounts: LinkedAccount[];
  canSubmit: boolean;
  fundingMode?: "PREPAID" | "UNFUNDED";
  requiresBioLink?: boolean;
  bioLinkUrl?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [postUrl, setPostUrl] = useState("");
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [unpaidOptIn, setUnpaidOptIn] = useState(false);
  const [bioLinkOptIn, setBioLinkOptIn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [preflightState, setPreflight] = useState<PreflightResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isUnfunded = fundingMode === "UNFUNDED";
  const detectedPlatform = detectPlatform(postUrl);
  const shortTikTokLink = !detectedPlatform && isTikTokShortLink(postUrl);
  const matchingAccounts = detectedPlatform ? accounts.filter((account) => account.platform === detectedPlatform) : [];
  const selectedAccount = matchingAccounts.find((account) => account.id === selectedAccountId) ?? matchingAccounts[0];
  const shouldCheckPreflight = Boolean(
    open && postUrl.trim() && detectedPlatform && matchingAccounts.length > 0,
  );
  const preflight = shouldCheckPreflight ? preflightState : null;
  const canSend =
    canSubmit &&
    Boolean(postUrl && detectedPlatform && selectedAccount) &&
    Boolean(preflight?.ready) &&
    (!isUnfunded || unpaidOptIn) &&
    (!requiresBioLink || bioLinkOptIn) &&
    !isChecking &&
    !isSubmitting;

  useEffect(() => {
    const trimmed = postUrl.trim();
    if (!shouldCheckPreflight) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsChecking(true);
      setError(null);
      try {
        const res = await fetch(`/api/campaigns/${encodeURIComponent(campaignId)}/submissions/preflight`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            postUrl: trimmed,
            socialAccountId: selectedAccount?.id,
          }),
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json() as PreflightResult;
          setPreflight(data);
        } else {
          const errData = (await res.json().catch(() => null)) as { error?: string } | null;
          setPreflight(null);
          setError(errData?.error ?? "Unable to run preflight checks for this link.");
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setPreflight(null);
          setError("Network error while checking link.");
        }
      } finally {
        if (!controller.signal.aborted) setIsChecking(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [shouldCheckPreflight, campaignId, postUrl, selectedAccount?.id]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAccount || !detectedPlatform || !canSubmit || (isUnfunded && !unpaidOptIn)) return;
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

  const failedCount = preflight ? preflight.totalCount - preflight.passedCount : 0;

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setPreflight(null);
      setIsChecking(false);
      setUnpaidOptIn(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
              Link a social account
            </span>
            {accounts.length > 0 ? <span className="text-copy-muted">Connected</span> : <Link className="font-semibold text-brand hover:underline" href="/profile#social-accounts">Connect in profile</Link>}
          </li>
        </ul>

        {accounts.length === 0 && (
          <div className="rounded-xl border border-warning/30 bg-warning/10 p-3.5 text-xs leading-relaxed text-copy-primary">
            <p className="font-semibold">Link a social account before submitting.</p>
            <p className="mt-1 text-copy-secondary">
              We verify post ownership via your linked TikTok, Instagram, or YouTube account.
            </p>
            <Link
              href="/profile#social-accounts"
              className="mt-2.5 inline-flex min-h-9 items-center rounded-lg bg-brand px-3 text-xs font-bold text-on-brand hover:bg-brand-hover"
            >
              Connect social account
            </Link>
          </div>
        )}

        <form className="space-y-4" onSubmit={submit}>
          <label className="block space-y-1.5 text-sm font-semibold text-copy-primary">
            Post URL
            <input
              required
              type="url"
              value={postUrl}
              onChange={(event) => {
                const value = event.target.value;
                setPostUrl(value);
                if (!value.trim()) {
                  setPreflight(null);
                  setIsChecking(false);
                }
              }}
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
              <Select
                value={selectedAccount?.id || undefined}
                onValueChange={setSelectedAccountId}
                disabled={!detectedPlatform || matchingAccounts.length === 0}
              >
                <SelectTrigger className="h-11 font-normal">
                  <SelectValue
                    placeholder={
                      detectedPlatform ? "No matching account" : "Detect platform first"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {matchingAccounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {platformLabel(account.platform)} · {account.handle}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>

          {(isChecking || preflight) && (
            <div className="rounded-xl border border-surface-border bg-base p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                {isChecking ? (
                  <span className="flex items-center gap-1.5 text-copy-secondary">
                    <Loading size="xs" aria-hidden="true" />
                    Running submission checks…
                  </span>
                ) : preflight?.ready ? (
                  <span className="text-success">
                    All checks passed · {preflight.passedCount} of {preflight.totalCount}
                  </span>
                ) : (
                  <span className="text-error">
                    {failedCount} {failedCount === 1 ? "check" : "checks"} failed · {preflight?.passedCount ?? 0} of {preflight?.totalCount ?? 3}
                  </span>
                )}
              </div>

              {preflight && (
                <ul className="space-y-2 border-t border-surface-border pt-2.5">
                  {preflight.checks.map((check) => (
                    <li key={check.key} className="flex items-start gap-2 text-xs">
                      {check.passed ? (
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
                      ) : (
                        <XCircle className="mt-0.5 size-3.5 shrink-0 text-error" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <span className="font-semibold text-copy-primary">
                          {check.label}, {check.passed ? "passed" : "failed"}
                        </span>
                        <p className="text-copy-muted leading-snug">{check.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {shortTikTokLink && (
            <p className="rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-copy-secondary">
              Short TikTok links (<code className="font-mono">vm.tiktok.com</code> / <code className="font-mono">vt.tiktok.com</code>) aren&apos;t supported. Open the link in your browser and paste the full <code className="font-mono">/video/...</code> URL.
            </p>
          )}

          {requiresBioLink && (
            <label className="flex items-start gap-2.5 rounded-xl border border-brand/30 bg-brand-dim/20 p-3 text-xs leading-5 text-copy-primary">
              <input
                type="checkbox"
                checked={bioLinkOptIn}
                onChange={(event) => setBioLinkOptIn(event.target.checked)}
                required
                className="mt-0.5 size-4 shrink-0 rounded border-surface-border accent-brand"
              />
              <span>
                I added the required link{bioLinkUrl ? ` (${bioLinkUrl})` : ""} to my social bio
              </span>
            </label>
          )}

          {isUnfunded && (
            <label className="flex items-start gap-2.5 rounded-xl border border-rose-300/60 bg-rose-500/8 p-3 text-xs leading-5 text-copy-primary dark:border-rose-400/35">
              <input
                type="checkbox"
                checked={unpaidOptIn}
                onChange={(event) => setUnpaidOptIn(event.target.checked)}
                required
                className="mt-0.5 size-4 shrink-0 rounded border-surface-border accent-rose-600"
              />
              <span>I understand this is an unpaid community campaign with no ETB payout</span>
            </label>
          )}

          {error && <p role="alert" className="rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
          {!canSubmit && <p className="text-sm text-warning">This campaign is no longer accepting submissions.</p>}

          <button type="submit" disabled={!canSend} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-on-brand transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50">
            {isSubmitting ? "Submitting clip…" : preflight?.moderationMode === "AUTO" ? "Submit & auto-approve" : "Submit for review"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
