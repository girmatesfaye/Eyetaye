"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, HeartHandshake, Sparkles, Ticket } from "lucide-react";
import { Loading } from "@/components/ui/loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface UnfundedPassStatus {
  unfundedCampaignCredits: number;
  unfundedAccessExpiresAt: string | null;
  hasActiveAccess: boolean;
}

interface BrandPartnerPassCardProps {
  initialStatus: UnfundedPassStatus;
  initialPassCode?: string;
}

function formatExpiry(iso: string | null, hasCredits: boolean): string {
  if (!iso) {
    return hasCredits ? "No expiration" : "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function BrandPartnerPassCard({
  initialStatus,
  initialPassCode = "",
}: BrandPartnerPassCardProps) {
  const router = useRouter();
  const [status, setStatus] = useState<UnfundedPassStatus>(initialStatus);
  const [code, setCode] = useState(initialPassCode);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isExpired =
    !status.hasActiveAccess && status.unfundedCampaignCredits > 0;

  async function handleRedeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setErrorMsg("Enter a Partner Pass code to redeem.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/brand/unfunded-pass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<UnfundedPassStatus> & {
        creditsAdded?: number;
        error?: string;
      };

      if (!res.ok) {
        const message = data.error || "Unable to redeem Partner Pass code.";
        setErrorMsg(message);
        toast.error(message);
        return;
      }

      setStatus({
        unfundedCampaignCredits: data.unfundedCampaignCredits ?? status.unfundedCampaignCredits,
        unfundedAccessExpiresAt:
          data.unfundedAccessExpiresAt !== undefined
            ? data.unfundedAccessExpiresAt
            : status.unfundedAccessExpiresAt,
        hasActiveAccess: Boolean(data.hasActiveAccess),
      });
      setCode("");
      const added = data.creditsAdded ?? 0;
      toast.success(
        added > 0
          ? `Partner Pass redeemed! Added ${added} community campaign ${added === 1 ? "credit" : "credits"}.`
          : "Partner Pass redeemed!",
      );
      router.refresh();
    } catch {
      const message = "Network error while redeeming Partner Pass code.";
      setErrorMsg(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-surface-border bg-surface p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <HeartHandshake className="size-5 text-brand-primary" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-copy-primary">
              Community Partner Pass
            </h2>
          </div>
          <p className="text-sm text-copy-secondary">
            Redeem a Partner Pass code to launch free, community (&ldquo;Just for Love&rdquo;) campaigns without a prepaid ETB budget.
          </p>
        </div>

        <span
          className={
            status.hasActiveAccess
              ? "inline-flex items-center gap-1.5 rounded-full border border-state-success/30 bg-state-success/10 px-3 py-1 text-xs font-semibold text-state-success"
              : "inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface-elevated px-3 py-1 text-xs font-semibold text-copy-muted"
          }
        >
          {status.hasActiveAccess ? (
            <>
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              Active
            </>
          ) : isExpired ? (
            "Expired"
          ) : (
            "No active pass"
          )}
        </span>
      </div>

      <dl className="grid gap-4 rounded-xl border border-surface-border bg-surface-elevated/50 p-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-copy-muted">
            Remaining community credits
          </dt>
          <dd className="mt-1 flex items-baseline gap-2 text-2xl font-bold tabular-nums text-copy-primary">
            <span>{status.unfundedCampaignCredits}</span>
            <span className="text-xs font-normal text-copy-secondary">
              {status.unfundedCampaignCredits === 1 ? "campaign" : "campaigns"}
            </span>
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-copy-muted">
            Pass expiration
          </dt>
          <dd className="mt-1 text-sm font-semibold text-copy-primary">
            {formatExpiry(
              status.unfundedAccessExpiresAt,
              status.unfundedCampaignCredits > 0,
            )}
          </dd>
        </div>
      </dl>

      <form onSubmit={handleRedeem} className="space-y-3">
        <div className="space-y-1.5">
          <label
            htmlFor="partner-pass-code"
            className="flex items-center gap-1.5 text-sm font-semibold text-copy-primary"
          >
            <Ticket className="size-4 text-copy-muted" aria-hidden="true" />
            Redeem Partner Pass Code
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="partner-pass-code"
              name="code"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="e.g. PARTNER-2026"
              autoComplete="off"
              className="font-mono uppercase sm:max-w-xs"
              disabled={submitting}
            />
            <Button
              type="submit"
              disabled={submitting || !code.trim()}
              className="gap-2"
            >
              {submitting ? (
                <>
                  <Loading size="sm" aria-hidden="true" />
                  Redeeming...
                </>
              ) : (
                <>
                  <Sparkles className="size-4" aria-hidden="true" />
                  Redeem code
                </>
              )}
            </Button>
          </div>
          {errorMsg ? (
            <p className="text-xs font-medium text-state-danger" role="alert">
              {errorMsg}
            </p>
          ) : (
            <p className="text-xs text-copy-muted">
              Codes are provided by the Eyetaye team for approved partner or community initiatives.
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
