"use client";

// Admin queue for reviewing and marking manual bank refunds for ended brand campaigns as paid.

import { useEffect, useState } from "react";
import { formatEtb } from "@/lib/utils";

interface BrandRefundItem {
  id: string;
  fundingMethod: string;
  grossSantim: number;
  feeSantim: number;
  netSantim: number;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  status: "PENDING" | "PAID" | "CANCELLED";
  providerRef: string | null;
  createdAt: string;
  processedAt: string | null;
  adminNote: string | null;
  requestedBy: { id: string; name: string | null; email: string | null } | null;
  processedBy: { id: string; name: string | null; email: string | null } | null;
  brand: { id: string; name: string };
  campaign: { id: string; title: string } | null;
}

interface UnclaimedLeftover {
  id: string;
  title: string;
  closedAt: string | null;
  amountSantim: number;
  fundingMethod: string;
  brand: { id: string; name: string };
}

export function BrandRefundsQueue() {
  const [statusFilter, setStatusFilter] = useState<"PENDING" | "PAID" | "CANCELLED">("PENDING");
  const [items, setItems] = useState<BrandRefundItem[]>([]);
  const [counts, setCounts] = useState({ PENDING: 0, PAID: 0, CANCELLED: 0 });
  const [unclaimed, setUnclaimed] = useState<UnclaimedLeftover[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [providerRef, setProviderRef] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/brand-refunds?status=${statusFilter}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load brand refunds.");
        return res.json();
      })
      .then((json) => {
        if (!active) return;
        setItems(json.items ?? []);
        setCounts(json.counts ?? { PENDING: 0, PAID: 0, CANCELLED: 0 });
        setUnclaimed(json.unclaimed ?? []);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Failed to load refunds.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, refreshVersion]);

  async function handleMarkPaid(id: string) {
    if (!providerRef.trim()) {
      setError("Please enter a bank transfer reference.");
      return;
    }
    setError(null);
    const res = await fetch(`/api/admin/brand-refunds/${id}/mark-paid`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerRef: providerRef.trim() }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Failed to mark refund as paid");
      return;
    }
    setPayingId(null);
    setProviderRef("");
    setLoading(true);
    setRefreshVersion((version) => version + 1);
  }

  async function handleCancel(id: string) {
    if (!window.confirm("Cancel this pending refund? Wallet credit will be restored when applicable.")) return;
    const res = await fetch(`/api/admin/brand-refunds/${id}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminNote: "Cancelled by admin before bank transfer." }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Failed to cancel refund request");
      return;
    }
    setLoading(true);
    setRefreshVersion((version) => version + 1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Brand Cash Refunds</h1>
          <p className="text-sm text-copy-muted">
            Manual bank payouts for campaign leftovers and Brand Credit withdrawals.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => { setLoading(true); setStatusFilter("PENDING"); }}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${statusFilter === "PENDING"
                ? "bg-primary text-primary-foreground"
                : "border border-border-subtle"
              }`}
          >
            Pending ({counts.PENDING})
          </button>
          <button
            type="button"
            onClick={() => { setLoading(true); setStatusFilter("PAID"); }}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${statusFilter === "PAID"
                ? "bg-primary text-primary-foreground"
                : "border border-border-subtle"
              }`}
          >
            Paid ({counts.PAID})
          </button>
          <button
            type="button"
            onClick={() => { setLoading(true); setStatusFilter("CANCELLED"); }}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${statusFilter === "CANCELLED"
                ? "bg-primary text-primary-foreground"
                : "border border-border-subtle"
              }`}
          >
            Cancelled ({counts.CANCELLED})
          </button>
        </div>
      </div>

      {statusFilter === "PENDING" && unclaimed.length > 0 && (
        <section className="space-y-3 border-y border-state-warning/40 py-4">
          <div>
            <h2 className="text-sm font-bold">Unclaimed campaign leftovers</h2>
            <p className="mt-1 text-xs text-copy-muted">Awaiting brand choice or the scheduled 14-day auto-credit.</p>
          </div>
          <div className="divide-y divide-surface-border">
            {unclaimed.map((campaign) => (
              <div key={campaign.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{campaign.brand.name} · {campaign.title}</p>
                  <p className="text-xs text-copy-muted">Funded via {campaign.fundingMethod}{campaign.closedAt ? ` · Closed ${new Date(campaign.closedAt).toLocaleDateString("en-ET")}` : ""}</p>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums">{formatEtb(campaign.amountSantim)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}

      {loading ? (
        <p className="text-sm text-copy-muted">Loading refund requests...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-copy-muted">No {statusFilter.toLowerCase()} brand refunds.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-border-subtle bg-surface p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">
                    {item.brand.name} — {item.campaign?.title ?? "Brand Wallet withdrawal"}
                  </p>
                  <p className="text-xs text-copy-muted">
                    Method: {item.fundingMethod} · Gross: {formatEtb(item.grossSantim)} · Fee:{" "}
                    {formatEtb(item.feeSantim)} · Net Payout:{" "}
                    <strong className="text-copy-primary">{formatEtb(item.netSantim)}</strong>
                  </p>
                </div>
                <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium">
                  {item.status}
                </span>
              </div>

              <p className="text-xs text-copy-muted">
                Bank: <strong>{item.bankName}</strong> · Acc:{" "}
                <strong>{item.accountNumber}</strong> · Holder:{" "}
                <strong>{item.accountHolderName}</strong>
              </p>
              <p className="text-xs text-copy-muted">
                Requested by {item.requestedBy?.name || item.requestedBy?.email || "unknown"} on {new Date(item.createdAt).toLocaleDateString("en-ET")}
                {item.processedBy ? ` · Processed by ${item.processedBy.name || item.processedBy.email || item.processedBy.id}` : ""}
                {item.processedAt ? ` on ${new Date(item.processedAt).toLocaleDateString("en-ET")}` : ""}
              </p>
              {item.adminNote && <p className="text-xs text-copy-secondary">Admin note: {item.adminNote}</p>}

              {item.status === "PENDING" && (
                <div className="pt-1">
                  {payingId === item.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        placeholder="Bank transfer reference (e.g. FT24...)"
                        value={providerRef}
                        onChange={(e) => setProviderRef(e.target.value)}
                        className="rounded-md border border-border-subtle bg-background px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleMarkPaid(item.id)}
                        className="rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
                      >
                        Confirm Paid
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(item.id)}
                        className="rounded-lg border border-state-error/40 px-3 py-1 text-xs font-medium text-state-error"
                      >
                        Cancel request
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPayingId(null);
                          setProviderRef("");
                        }}
                        className="text-xs text-copy-muted"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPayingId(item.id)}
                      className="rounded-lg border border-border-subtle px-3 py-1 text-xs font-medium hover:bg-surface-muted"
                    >
                      Mark Refund Paid
                    </button>
                  )}
                </div>
              )}

              {item.providerRef && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                  Paid Ref: {item.providerRef}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
