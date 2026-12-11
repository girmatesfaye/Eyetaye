"use client";

// Brand leftover-budget action card for moving unspent funds to Brand Credit or requesting a manual bank refund.

import { useEffect, useState } from "react";
import { formatEtb } from "@/lib/utils";

interface RefundBreakdown {
  grossSantim: number;
  feeSantim: number;
  netSantim: number;
  feePct: number;
}

interface RefundStateResponse {
  campaignStatus: string;
  fundingMethod: "JAMI" | "BANK" | "CREDIT";
  breakdown: RefundBreakdown;
  refundRequest: {
    id: string;
    status: "PENDING" | "PAID" | "CANCELLED";
    grossSantim: number;
    feeSantim: number;
    netSantim: number;
    bankName: string;
    accountNumber: string;
    providerRef: string | null;
    createdAt: string;
  } | null;
  walletTransaction: {
    id: string;
    type: string;
    amountSantim: number;
    createdAt: string;
  } | null;
}

export function BrandLeftoverBudgetCard({
  campaignId,
  status,
  brandRefundSantim,
}: {
  campaignId: string;
  status: string;
  brandRefundSantim: number | null;
}) {
  const [data, setData] = useState<RefundStateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [showRefundForm, setShowRefundForm] = useState(false);
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const shouldShow = status === "CLOSED" && (brandRefundSantim ?? 0) > 0;

  useEffect(() => {
    if (!shouldShow) return;
    let active = true;
    fetch(`/api/brand/campaigns/${campaignId}/refund`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: RefundStateResponse | null) => {
        if (active && json) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [campaignId, shouldShow]);

  if (!shouldShow) return null;

  async function handleMoveToCredit() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/brand/campaigns/${campaignId}/credit`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to move funds to Brand Credit");
      const refreshed = await fetch(`/api/brand/campaigns/${campaignId}/refund`).then((r) =>
        r.json(),
      );
      setData(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestRefund(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/brand/campaigns/${campaignId}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bankName, accountNumber, accountHolderName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to submit refund request");
      const refreshed = await fetch(`/api/brand/campaigns/${campaignId}/refund`).then((r) =>
        r.json(),
      );
      setData(refreshed);
      setShowRefundForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-5 rounded-2xl border border-brand/25 bg-brand-dim/10 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-surface-border pb-4">
        <div>
          <p className="text-xs font-semibold text-copy-muted">Unspent budget</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-copy-primary">
            {formatEtb(brandRefundSantim ?? 0)}
          </p>
          <p className="mt-1 text-xs text-copy-secondary">
            Keep 100% as Eyetaye Brand Credit for your next campaign, or request a manual bank refund.
          </p>
        </div>
        <span className="rounded-full border border-brand/30 bg-brand-dim px-2.5 py-1 text-xs font-semibold text-brand">
          Available
        </span>
      </div>

      {loading && <p className="mt-3 text-xs text-copy-muted">Loading refund options...</p>}
      {error && (
        <p className="mt-3 rounded-lg border border-state-error/30 bg-state-error/10 px-3 py-2 text-xs text-state-error">
          {error}
        </p>
      )}

      {data?.walletTransaction && (
        <div className="mt-4 rounded-xl border border-state-success/30 bg-state-success/10 p-3.5 text-xs font-medium text-state-success">
          Moved {formatEtb(data.walletTransaction.amountSantim)} to your Brand Credit wallet.
        </div>
      )}

      {data?.refundRequest && (
        <div className="mt-4 rounded-xl border border-state-warning/30 bg-state-warning/10 p-3.5 text-xs text-copy-primary">
          {data.refundRequest.status === "CANCELLED" ? (
            <>The previous refund request was cancelled. You can choose Brand Credit or submit a new request.</>
          ) : (
            <>Cash refund status: <strong>{data.refundRequest.status}</strong> — Net payout{" "}
              <span className="font-mono font-semibold">{formatEtb(data.refundRequest.netSantim)}</span> to{" "}
              {data.refundRequest.bankName} ({data.refundRequest.accountNumber})
              {data.refundRequest.providerRef ? ` · Ref: ${data.refundRequest.providerRef}` : ""}.</>
          )}
        </div>
      )}

      {data && !data.walletTransaction && (!data.refundRequest || data.refundRequest.status === "CANCELLED") && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={submitting}
              onClick={handleMoveToCredit}
              className="flex flex-col items-start rounded-xl bg-brand px-4 py-3 text-left text-on-brand transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <span className="text-xs font-bold">Keep 100% as Brand Credit</span>
              <span className="mt-0.5 font-mono text-xs opacity-90">
                {formatEtb(data.breakdown.grossSantim)} · Instant
              </span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowRefundForm((v) => !v)}
              className="flex flex-col items-start rounded-xl border border-surface-border bg-base px-4 py-3 text-left text-copy-primary transition-colors hover:bg-subtle disabled:opacity-50"
            >
              <span className="text-xs font-bold">Request Cash Refund</span>
              <span className="mt-0.5 text-xs text-copy-muted">
                Manual bank transfer · 1–3 business days
              </span>
            </button>
          </div>

          {showRefundForm && (
            <form onSubmit={handleRequestRefund} className="space-y-3 rounded-xl border border-surface-border bg-base p-4">
              {data.fundingMethod === "JAMI" ? (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  This campaign was funded via JamiDev. A non-refundable {data.breakdown.feePct}% gateway
                  fee ({formatEtb(data.breakdown.feeSantim)}) applies to cash refunds. Net bank payout:{" "}
                  <strong>{formatEtb(data.breakdown.netSantim)}</strong>. Manual bank transfers take 1–3
                  business days.
                </p>
              ) : (
                <p className="text-xs text-copy-muted">
                  Net bank payout: <strong>{formatEtb(data.breakdown.netSantim)}</strong>. Manual bank
                  transfers are processed by admin within 1–3 business days.
                </p>
              )}

              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  required
                  placeholder="Bank Name (e.g. CBE)"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="rounded-md border border-border-subtle bg-background px-2.5 py-1.5 text-xs"
                />
                <input
                  required
                  placeholder="Account Number"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="rounded-md border border-border-subtle bg-background px-2.5 py-1.5 text-xs"
                />
                <input
                  required
                  placeholder="Account Holder Name"
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  className="rounded-md border border-border-subtle bg-background px-2.5 py-1.5 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-foreground px-3 py-1.5 text-xs font-medium text-background hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Manual Refund Request"}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
