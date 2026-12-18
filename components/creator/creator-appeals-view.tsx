"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ExternalLink, LoaderCircle, MessageSquare, AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type AppealData = {
  id: string;
  status: "OPEN" | "UPHELD" | "OVERRULED";
  reason: string;
  adminNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
};

type RejectedSubmission = {
  id: string;
  postUrl: string;
  platform: string;
  rejectionReason: string | null;
  submittedAt: string;
  campaign: { id: string; title: string };
  appeals: AppealData[];
};

function AppealStatusBadge({ status }: { status: AppealData["status"] }) {
  if (status === "OPEN") return <Badge variant="secondary" className="text-xs gap-1"><Clock className="h-3 w-3" />Under review</Badge>;
  if (status === "OVERRULED") return <Badge className="text-xs gap-1 bg-primary text-primary-foreground"><CheckCircle2 className="h-3 w-3" />Approved</Badge>;
  return <Badge variant="destructive" className="text-xs gap-1"><AlertCircle className="h-3 w-3" />Upheld</Badge>;
}

function SubmissionRow({
  submission,
  initialOpen = false,
  onAppealed,
}: {
  submission: RejectedSubmission;
  initialOpen?: boolean;
  onAppealed: (id: string, appeal: AppealData) => void;
}) {
  const [showForm, setShowForm] = useState(initialOpen);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const latestAppeal = submission.appeals[0];
  const hasAppealed = !!latestAppeal;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reason.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/submissions/${submission.id}/appeal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await res.json() as { appeal?: AppealData; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed to submit appeal.");
      onAppealed(submission.id, data.appeal!);
      setShowForm(false);
      setReason("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-card">
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0 space-y-1">
          <p className="font-medium text-sm leading-snug">{submission.campaign.title}</p>
          <p className="text-xs text-muted-foreground">{submission.platform}</p>
          {submission.rejectionReason && (
            <p className="text-xs text-destructive/80 bg-destructive/8 rounded px-2 py-1 inline-block">
              {submission.rejectionReason}
            </p>
          )}
        </div>
        <div className="shrink-0 flex flex-col items-end gap-2">
          <a
            href={submission.postUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-primary hover:underline"
          >
            Post <ExternalLink className="h-3 w-3" />
          </a>
          {hasAppealed ? (
            <AppealStatusBadge status={latestAppeal.status} />
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="text-xs h-7 gap-1"
              onClick={() => setShowForm((v) => !v)}
            >
              <MessageSquare className="h-3 w-3" />
              Appeal
            </Button>
          )}
        </div>
      </div>

      {/* Appeal outcome note */}
      {hasAppealed && latestAppeal.adminNote && (
        <div className="px-4 pb-3">
          <p className="text-xs text-muted-foreground">
            <span className="font-medium">Admin note: </span>{latestAppeal.adminNote}
          </p>
        </div>
      )}

      {/* Appeal form */}
      {showForm && !hasAppealed && (
        <form onSubmit={handleSubmit} className="border-t border-border p-4 space-y-3">
          <label className="text-xs font-medium text-foreground block">
            Explain your appeal
          </label>
          <Textarea
            className="text-xs min-h-[80px] resize-none"
            placeholder="Describe why you believe this rejection was incorrect (at least 10 characters)…"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            minLength={10}
            autoFocus
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" className="gap-1.5" disabled={loading || reason.trim().length < 10}>
              {loading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <MessageSquare className="h-3.5 w-3.5" />}
              Submit appeal
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => { setShowForm(false); setReason(""); setError(null); }}
              disabled={loading}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function CreatorAppealsView() {
  const searchParams = useSearchParams();
  const targetSubmissionId = searchParams.get("submissionId");
  const [submissions, setSubmissions] = useState<RejectedSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    fetch("/api/submissions/rejected")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load rejected clips.");
        return res.json() as Promise<{ submissions: RejectedSubmission[] }>;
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
  }, []);

  function handleAppealed(submissionId: string, appeal: AppealData) {
    setSubmissions((prev) =>
      prev.map((s) => (s.id === submissionId ? { ...s, appeals: [appeal, ...s.appeals] } : s)),
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <LoaderCircle className="h-5 w-5 animate-spin mr-2" /> Loading…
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

  if (submissions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <CheckCircle2 className="h-10 w-10 mb-3 text-primary/40" />
        <p className="font-medium">No rejected clips</p>
        <p className="text-sm mt-1">None of your clips have been rejected.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {submissions.map((s) => (
        <SubmissionRow
          key={s.id}
          submission={s}
          initialOpen={targetSubmissionId === s.id}
          onAppealed={handleAppealed}
        />
      ))}
    </div>
  );
}
