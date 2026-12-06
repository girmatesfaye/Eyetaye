"use client";

// Admin queue for reviewing and marking manual bank refunds for ended brand campaigns as paid.

import { useCallback, useEffect, useState } from "react";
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
  brand: { id: string; name: string };
  campaign: { id: string; title: string };
}

export function BrandRefundsQueue() {
  const [statusFilter, setStatusFilter] = useState<"PENDING" | "PAID">("PENDING");
  const [items, setItems] = useState<BrandRefundItem[]>([]);
  const [counts, setCounts] = useState({ PENDING: 0, PAID: 0, CANCELLED: 0 });
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [providerRef, setProviderRef] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/brand-refunds?status=${statusFilter}`);
      if (res.ok) {
        const json = await res.json();
        setItems(json.items ?? []);
        setCounts(json.counts ?? { PENDING: 0, PAID: 0, CANCELLED: 0 });
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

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
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Brand Cash Refunds</h1>
          <p className="text-sm text-copy-muted">
            Manual bank transfers for unspent campaign budgets (Jami 7% fee already deducted).
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("PENDING")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${statusFilter === "PENDING"
                ? "bg-primary text-primary-foreground"
                : "border border-border-subtle"
              }`}
          >
            Pending ({counts.PENDING})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("PAID")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${statusFilter === "PAID"
                ? "bg-primary text-primary-foreground"
                : "border border-border-subtle"
              }`}
          >
            Paid ({counts.PAID})
          </button>
        </div>
      </div>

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
                    {item.brand.name} — {item.campaign.title}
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
