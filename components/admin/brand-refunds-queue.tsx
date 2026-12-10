"use client";

// Admin queue for reviewing and marking manual bank refunds for ended brand campaigns as paid.

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Landmark,
  LoaderCircle,
  Receipt,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, formatEtb } from "@/lib/utils";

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

function RefundStatusBadge({ status }: { status: BrandRefundItem["status"] }) {
  if (status === "PAID") {
    return (
      <Badge variant="outline" className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="size-3" aria-hidden="true" />
        Paid
      </Badge>
    );
  }
  if (status === "CANCELLED") {
    return (
      <Badge variant="outline" className="gap-1 border-error/40 bg-error/10 text-error">
        <XCircle className="size-3" aria-hidden="true" />
        Cancelled
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1 border-warning/40 bg-warning/10 text-warning">
      <Clock className="size-3" aria-hidden="true" />
      Pending
    </Badge>
  );
}

function CopyChip({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`Copied ${label}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(`Unable to copy ${label}`);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title={`Copy ${label}`}
      aria-label={`Copy ${label}`}
      className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-base px-1.5 py-0.5 font-mono text-[11px] font-medium text-copy-secondary transition-colors hover:border-brand/40 hover:text-copy-primary"
    >
      {copied ? (
        <Check className="size-3 text-state-success" aria-hidden="true" />
      ) : (
        <Copy className="size-3" aria-hidden="true" />
      )}
    </button>
  );
}

export function BrandRefundsQueue() {
  const [statusFilter, setStatusFilter] = useState<"PENDING" | "PAID" | "CANCELLED">("PENDING");
  const [items, setItems] = useState<BrandRefundItem[]>([]);
  const [counts, setCounts] = useState({ PENDING: 0, PAID: 0, CANCELLED: 0 });
  const [unclaimed, setUnclaimed] = useState<UnclaimedLeftover[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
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
        setError(null);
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
      toast.error("Please enter a bank transfer reference.");
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/brand-refunds/${id}/mark-paid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerRef: providerRef.trim() }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Failed to mark refund as paid.");
      }
      toast.success("Refund marked as paid.");
      setPayingId(null);
      setProviderRef("");
      setLoading(true);
      setRefreshVersion((version) => version + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark refund as paid.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancel(id: string) {
    if (!window.confirm("Cancel this pending refund? Wallet credit will be restored when applicable.")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/brand-refunds/${id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNote: "Cancelled by admin before bank transfer." }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Failed to cancel refund request.");
      }
      toast.success("Refund request cancelled.");
      setPayingId(null);
      setLoading(true);
      setRefreshVersion((version) => version + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel refund request.");
    } finally {
      setBusyId(null);
    }
  }

  const tabs: { key: "PENDING" | "PAID" | "CANCELLED"; label: string; count: number }[] = [
    { key: "PENDING", label: "Pending", count: counts.PENDING },
    { key: "PAID", label: "Paid", count: counts.PAID },
    { key: "CANCELLED", label: "Cancelled", count: counts.CANCELLED },
  ];

  const unclaimedTotalSantim = unclaimed.reduce((sum, u) => sum + u.amountSantim, 0);

  return (
    <div className="space-y-6">
      {/* Header + Filter Tabs */}
      <header className="flex flex-col gap-4 border-b border-surface-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Brand Cash Refunds</h1>
          <p className="mt-1 text-sm text-copy-muted">
            Manual bank payouts for ended campaigns and Brand Credit withdrawals.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-surface-border bg-surface p-1">
          {tabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  if (statusFilter === tab.key) return;
                  setLoading(true);
                  setStatusFilter(tab.key);
                }}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  active
                    ? "bg-brand text-on-brand shadow-sm"
                    : "text-copy-secondary hover:text-copy-primary",
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                    active ? "bg-white/20 text-white" : "bg-subtle text-copy-muted",
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Summary Strip */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-surface-border bg-surface p-4">
          <p className="text-xs font-medium text-copy-muted">Pending payouts</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-copy-primary">
            {counts.PENDING}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface p-4">
          <p className="text-xs font-medium text-copy-muted">Completed refunds</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-state-success">
            {counts.PAID}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface p-4">
          <p className="text-xs font-medium text-copy-muted">Unclaimed leftovers</p>
          <div className="mt-1 flex items-baseline gap-2">
            <p className="font-mono text-2xl font-bold tabular-nums text-copy-primary">
              {unclaimed.length}
            </p>
            {unclaimedTotalSantim > 0 && (
              <span className="font-mono text-xs font-semibold tabular-nums text-copy-muted">
                ({formatEtb(unclaimedTotalSantim)})
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Unclaimed Leftovers Banner */}
      {statusFilter === "PENDING" && unclaimed.length > 0 && (
        <section className="rounded-2xl border border-state-warning/40 bg-state-warning/5 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-state-warning" aria-hidden="true" />
              <h2 className="text-sm font-bold text-copy-primary">Unclaimed campaign leftovers</h2>
            </div>
            <span className="text-xs text-copy-muted">14-day auto-credit window</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {unclaimed.map((campaign) => (
              <div
                key={campaign.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-copy-primary">
                    {campaign.brand.name} · {campaign.title}
                  </p>
                  <p className="mt-0.5 text-xs text-copy-muted">
                    {campaign.fundingMethod}
                    {campaign.closedAt ? ` · Closed ${new Date(campaign.closedAt).toLocaleDateString("en-ET")}` : ""}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-copy-primary">
                  {formatEtb(campaign.amountSantim)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-sm font-medium text-state-error"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Refund Queue */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-surface-border bg-surface py-12 text-sm text-copy-muted">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Loading refund requests...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-surface-border bg-surface py-12 text-center">
          <Receipt className="mx-auto size-8 text-copy-muted/60" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-copy-primary">
            No {statusFilter.toLowerCase()} brand refunds
          </p>
          <p className="mt-1 text-xs text-copy-muted">
            Requests in this status will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isPaying = payingId === item.id;
            const isBusy = busyId === item.id;

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-surface-border bg-surface p-5 space-y-4 transition-colors hover:border-border-subtle"
              >
                {/* Top Row: Brand / Campaign + Net Payout + Status */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-copy-primary">
                        <Building2 className="size-4 text-copy-muted" aria-hidden="true" />
                        {item.brand.name}
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        {item.fundingMethod}
                      </Badge>
                      <RefundStatusBadge status={item.status} />
                    </div>
                    <p className="truncate text-xs text-copy-secondary">
                      {item.campaign?.title ?? "Brand Wallet withdrawal"}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
                      Net payout
                    </p>
                    <p className="font-mono text-xl font-bold tabular-nums text-copy-primary">
                      {formatEtb(item.netSantim)}
                    </p>
                  </div>
                </div>

                {/* 3-Column Structured Grid */}
                <div className="grid gap-3 rounded-xl border border-border-subtle bg-base p-3.5 text-xs sm:grid-cols-3">
                  {/* Bank Account */}
                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5 font-semibold text-copy-muted">
                      <Landmark className="size-3.5" aria-hidden="true" />
                      Bank destination
                    </p>
                    <p className="font-semibold text-copy-primary">{item.bankName}</p>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold text-copy-primary">
                        {item.accountNumber}
                      </span>
                      <CopyChip value={item.accountNumber} label="account number" />
                    </div>
                    <p className="text-copy-secondary">{item.accountHolderName}</p>
                  </div>

                  {/* Amount Breakdown */}
                  <div className="space-y-1">
                    <p className="font-semibold text-copy-muted">Breakdown</p>
                    <div className="flex justify-between gap-2 text-copy-secondary">
                      <span>Gross</span>
                      <span className="font-mono tabular-nums">{formatEtb(item.grossSantim)}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-copy-secondary">
                      <span>Fee</span>
                      <span className="font-mono tabular-nums">{formatEtb(item.feeSantim)}</span>
                    </div>
                    <div className="flex justify-between gap-2 border-t border-border-subtle pt-1 font-semibold text-copy-primary">
                      <span>Net</span>
                      <span className="font-mono tabular-nums">{formatEtb(item.netSantim)}</span>
                    </div>
                  </div>

                  {/* Audit & Reference */}
                  <div className="space-y-1">
                    <p className="font-semibold text-copy-muted">Audit</p>
                    <p className="truncate text-copy-secondary">
                      By {item.requestedBy?.name || item.requestedBy?.email || "Unknown"}
                    </p>
                    <p className="text-copy-muted">
                      {new Date(item.createdAt).toLocaleDateString("en-ET", { dateStyle: "medium" })}
                    </p>
                    {item.processedBy && (
                      <p className="truncate text-copy-muted">
                        Processed by {item.processedBy.name || item.processedBy.email || item.processedBy.id}
                      </p>
                    )}
                    {item.providerRef && (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <Badge
                          variant="outline"
                          className="border-emerald-500/40 bg-emerald-500/10 font-mono text-[11px] text-emerald-700 dark:text-emerald-400"
                        >
                          Ref: {item.providerRef}
                        </Badge>
                        <CopyChip value={item.providerRef} label="transfer reference" />
                      </div>
                    )}
                  </div>
                </div>

                {item.adminNote && (
                  <p className="rounded-lg bg-subtle px-3 py-2 text-xs text-copy-secondary">
                    Note: {item.adminNote}
                  </p>
                )}

                {/* Actions */}
                {item.status === "PENDING" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                    {isPaying ? (
                      <div className="flex w-full flex-wrap items-center gap-2">
                        <Input
                          placeholder="Bank transfer reference (e.g. FT24...)"
                          value={providerRef}
                          onChange={(e) => setProviderRef(e.target.value)}
                          className="h-9 max-w-xs text-xs"
                          disabled={isBusy}
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleMarkPaid(item.id)}
                          className="h-9 rounded-lg"
                        >
                          {isBusy ? (
                            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="size-3.5" aria-hidden="true" />
                          )}
                          Confirm Paid
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => {
                            setPayingId(null);
                            setProviderRef("");
                          }}
                          className="h-9 rounded-lg"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                          Close
                        </Button>
                      </div>
                    ) : (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => setPayingId(item.id)}
                          className="h-9 rounded-lg"
                        >
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Mark Refund Paid
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleCancel(item.id)}
                          className="h-9 rounded-lg border-state-error/40 text-state-error hover:bg-state-error/10"
                        >
                          {isBusy ? (
                            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <XCircle className="size-3.5" aria-hidden="true" />
                          )}
                          Cancel request
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
