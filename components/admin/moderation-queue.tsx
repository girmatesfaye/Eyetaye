"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Check,
  ExternalLink,
  X,
  ShieldAlert,
  MessageSquare,
} from "lucide-react";
import { Loading } from "@/components/ui/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Submission = {
  id: string;
  postUrl: string;
  platform: string;
  baselineViews: number | null;
  submittedAt: string;
  user: {
    id: string;
    email: string | null;
    telegramUsername: string | null;
  };
  campaign: {
    id: string;
    title: string;
    brief: string;
    type: string;
  };
  socialAccount: {
    handle: string;
    platform: string;
  };
};

const PRESET_REASONS = [
  "Wrong Audio",
  "Missing Logo",
  "Low Quality",
  "Off-Brief",
];

function SubmissionCard({
  submission,
  showApprove,
  onDecision,
}: {
  submission: Submission;
  showApprove: boolean;
  onDecision: (id: string) => void;
}) {
  const [rejectionReason, setRejectionReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [loading, setLoading] = useState<"approve" | "reject" | "ban" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showReject, setShowReject] = useState(false);

  const effectiveReason = rejectionReason === "__custom__" ? customReason : rejectionReason;

  async function handleApprove() {
    setLoading("approve");
    setError(null);
    try {
      const res = await fetch(`/api/admin/submissions/${submission.id}/approve`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        throw new Error(data.error ?? "Failed to approve.");
      }
      onDecision(submission.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve.");
    } finally {
      setLoading(null);
    }
  }

  async function handleReject(e: FormEvent) {
    e.preventDefault();
    if (!effectiveReason.trim()) {
      setError("A rejection reason is required.");
      return;
    }
    setLoading("reject");
    setError(null);
    try {
      const res = await fetch(`/api/admin/submissions/${submission.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rejectionReason: effectiveReason.trim() }),
      });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        throw new Error(data.error ?? "Failed to reject.");
      }
      onDecision(submission.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject.");
    } finally {
      setLoading(null);
    }
  }

  async function handleBan() {
    if (!confirm(`Ban user ${submission.user.email ?? submission.user.telegramUsername}? This will reject all their pending submissions.`)) return;
    setLoading("ban");
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${submission.user.id}/ban`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        throw new Error(data.error ?? "Failed to ban user.");
      }
      onDecision(submission.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to ban user.");
    } finally {
      setLoading(null);
    }
  }

  const platformColors: Record<string, string> = {
    TIKTOK: "bg-zinc-900 text-white",
    INSTAGRAM: "bg-pink-600 text-white",
    YOUTUBE: "bg-red-600 text-white",
  };

  return (
    <article className="border border-border rounded-lg overflow-hidden bg-card">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 p-4 border-b border-border">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-medium px-2 py-0.5 rounded ${platformColors[submission.platform] ?? "bg-muted"}`}>
              {submission.platform}
            </span>
            <Badge variant="outline" className="text-xs">{submission.campaign.type}</Badge>
          </div>
          <h2 className="mt-1.5 font-semibold text-sm leading-snug">{submission.campaign.title}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            @{submission.socialAccount.handle} &middot;{" "}
            {submission.user.email ?? `@${submission.user.telegramUsername}`}
          </p>
        </div>
        <a
          href={submission.postUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 flex items-center gap-1 text-xs text-primary hover:underline mt-0.5"
        >
          View post <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Campaign brief */}
      <div className="px-4 py-3 bg-muted/40 border-b border-border">
        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
          <span className="font-medium text-foreground">Brief: </span>
          {submission.campaign.brief}
        </p>
        {submission.baselineViews != null && (
          <p className="text-xs text-muted-foreground mt-1">
            Baseline views: <span className="font-medium text-foreground">{submission.baselineViews.toLocaleString()}</span>
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="p-4 space-y-3">
        {error && (
          <p className="text-xs text-destructive bg-destructive/10 rounded px-3 py-2">{error}</p>
        )}

        {!showReject ? (
          <div className="flex items-center gap-2">
            {showApprove && (
              <Button
                size="sm"
                className="flex-1 gap-1.5"
                onClick={handleApprove}
                disabled={loading !== null}
              >
                {loading === "approve" ? (
                  <Loading size="xs" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Approve
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              className="flex-1 gap-1.5 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
              onClick={() => setShowReject(true)}
              disabled={loading !== null}
            >
              <X className="h-3.5 w-3.5" />
              Reject
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="gap-1 text-muted-foreground hover:text-destructive"
              onClick={handleBan}
              disabled={loading !== null}
              title="Ban user"
            >
              {loading === "ban" ? (
                <Loading size="xs" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleReject} className="space-y-2.5">
            <p className="text-xs font-medium text-foreground flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> Rejection reason
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => { setRejectionReason(preset); setCustomReason(""); }}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                    rejectionReason === preset
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border hover:border-primary hover:text-primary"
                  }`}
                >
                  {preset}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRejectionReason("__custom__")}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  rejectionReason === "__custom__"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border hover:border-primary hover:text-primary"
                }`}
              >
                Custom…
              </button>
            </div>

            {rejectionReason === "__custom__" && (
              <Textarea
                className="text-xs min-h-[72px] resize-none"
                placeholder="Describe why this clip was rejected…"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                autoFocus
              />
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="submit"
                size="sm"
                variant="destructive"
                className="min-h-10 w-full gap-1.5 sm:flex-1"
                disabled={loading !== null || !effectiveReason.trim()}
              >
                {loading === "reject" ? (
                  <Loading size="xs" aria-hidden="true" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
                Confirm rejection
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-10 w-full sm:w-auto"
                onClick={() => { setShowReject(false); setRejectionReason(""); setCustomReason(""); setError(null); }}
                disabled={loading !== null}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}

export function ModerationQueue() {
  // Default to approved clips so admins can post-moderate auto-approved submissions before settlement.
  const [statusFilter, setStatusFilter] = useState<"PENDING_REVIEW" | "APPROVED">("APPROVED");
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    fetch(`/api/admin/submissions?status=${statusFilter}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load moderation queue.");
        return res.json() as Promise<{ submissions: Submission[] }>;
      })
      .then(({ submissions }) => {
        if (!ignore) setSubmissions(submissions);
      })
      .catch((err: unknown) => {
        if (!ignore) setError(err instanceof Error ? err.message : "Failed to load.");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [statusFilter]);

  function selectStatus(next: "PENDING_REVIEW" | "APPROVED") {
    if (next === statusFilter) return;
    setLoading(true);
    setError(null);
    setStatusFilter(next);
  }

  function handleDecision(id: string) {
    setSubmissions((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button
          size="sm"
          variant={statusFilter === "PENDING_REVIEW" ? "default" : "outline"}
          onClick={() => selectStatus("PENDING_REVIEW")}
        >
          Pending review
        </Button>
        <Button
          size="sm"
          variant={statusFilter === "APPROVED" ? "default" : "outline"}
          onClick={() => selectStatus("APPROVED")}
        >
          Approved (spot-check)
        </Button>
      </div>

      {loading ? (
        <Loading variant="section" label="Loading queue…" className="min-h-0 py-20" />
      ) : error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : submissions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Check className="h-10 w-10 mb-3 text-primary/40" />
          <p className="font-medium">Queue is clear</p>
          <p className="text-sm mt-1">
            {statusFilter === "PENDING_REVIEW"
              ? "No submissions pending review."
              : "No approved submissions yet."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {submissions.map((s) => (
            <SubmissionCard
              key={s.id}
              submission={s}
              showApprove={statusFilter === "PENDING_REVIEW"}
              onDecision={handleDecision}
            />
          ))}
        </div>
      )}
    </div>
  );
}
