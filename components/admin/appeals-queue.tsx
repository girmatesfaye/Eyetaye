"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  LoaderCircle,
  X,
  MessageSquare,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Appeal = {
  id: string;
  reason: string;
  status: "OPEN";
  createdAt: string;
  user: {
    id: string;
    email: string | null;
    telegramUsername: string | null;
  };
  submission: {
    id: string;
    postUrl: string;
    platform: string;
    rejectionReason: string | null;
    status: string;
    campaign: {
      id: string;
      title: string;
      brief: string;
    };
  };
};

function AppealCard({
  appeal,
  onResolved,
}: {
  appeal: Appeal;
  onResolved: (id: string) => void;
}) {
  const [adminNote, setAdminNote] = useState("");
  const [loading, setLoading] = useState<"upheld" | "overruled" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resolve(outcome: "UPHELD" | "OVERRULED") {
    setLoading(outcome === "UPHELD" ? "upheld" : "overruled");
    setError(null);
    try {
      const res = await fetch(`/api/admin/appeals/${appeal.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome, adminNote: adminNote.trim() || undefined }),
      });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        throw new Error(data.error ?? "Failed to resolve appeal.");
      }
      onResolved(appeal.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resolve.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <article className="border border-border rounded-lg overflow-hidden bg-card">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 p-4 border-b border-border">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className="text-xs">{appeal.submission.platform}</Badge>
            <Badge variant="secondary" className="text-xs">Appeal</Badge>
          </div>
          <h2 className="mt-1.5 font-semibold text-sm leading-snug">{appeal.submission.campaign.title}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {appeal.user.email ?? `@${appeal.user.telegramUsername}`}
          </p>
        </div>
        <a
          href={appeal.submission.postUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 flex items-center gap-1 text-xs text-primary hover:underline mt-0.5"
        >
          View post <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Rejection reason */}
      {appeal.submission.rejectionReason && (
        <div className="px-4 py-3 bg-destructive/5 border-b border-border">
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Rejection reason: </span>
            {appeal.submission.rejectionReason}
          </p>
        </div>
      )}

      {/* Creator appeal text */}
      <div className="px-4 py-3 bg-muted/40 border-b border-border">
        <p className="text-xs font-medium text-foreground mb-1 flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5" /> Creator&apos;s appeal
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">{appeal.reason}</p>
      </div>

      {/* Admin note + actions */}
      <div className="p-4 space-y-3">
        <div>
          <label className="text-xs font-medium text-foreground block mb-1.5">
            Admin note <span className="text-muted-foreground font-normal">(optional — sent to creator)</span>
          </label>
          <Textarea
            className="text-xs min-h-[64px] resize-none"
            placeholder="Add context for the creator…"
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
          />
        </div>

        {error && (
          <p className="text-xs text-destructive bg-destructive/10 rounded px-3 py-2">{error}</p>
        )}

        <div className="flex gap-2">
          <Button
            size="sm"
            className="flex-1 gap-1.5"
            onClick={() => resolve("OVERRULED")}
            disabled={loading !== null}
          >
            {loading === "overruled" ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Approve clip
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 gap-1.5 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
            onClick={() => resolve("UPHELD")}
            disabled={loading !== null}
          >
            {loading === "upheld" ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <X className="h-3.5 w-3.5" />
            )}
            Uphold rejection
          </Button>
        </div>
      </div>
    </article>
  );
}

export function AppealsQueue() {
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/appeals")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load appeals.");
        return res.json() as Promise<{ appeals: Appeal[] }>;
      })
      .then(({ appeals }) => {
        if (!ignore) setAppeals(appeals);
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
  }, []);

  function handleResolved(id: string) {
    setAppeals((prev) => prev.filter((a) => a.id !== id));
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <LoaderCircle className="h-5 w-5 animate-spin mr-2" /> Loading appeals…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        {error}
      </div>
    );
  }

  if (appeals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <Check className="h-10 w-10 mb-3 text-primary/40" />
        <p className="font-medium">No open appeals</p>
        <p className="text-sm mt-1">All appeals have been resolved.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {appeals.map((a) => (
        <AppealCard key={a.id} appeal={a} onResolved={handleResolved} />
      ))}
    </div>
  );
}
