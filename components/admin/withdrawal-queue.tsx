"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  LoaderCircle,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type WithdrawalStatus = "PENDING" | "PAID" | "FAILED";
type StatusFilter = WithdrawalStatus | "ALL";

interface WithdrawalItem {
  id: string;
  userId: string;
  creatorName: string;
  creatorEmail: string | null;
  creatorTelegramUsername: string | null;
  telebirrPhone: string;
  amountSantim: number;
  amountEtb: string;
  amountDecimalEtb: string;
  status: WithdrawalStatus;
  providerRef: string | null;
  failureReason: string | null;
  createdAt: string;
  processedAt: string | null;
  processedBy: { id: string; email: string | null } | null;
}

interface StatusCounts {
  PENDING: number;
  PAID: number;
  FAILED: number;
}

const FAILURE_PRESETS = [
  "Unregistered Telebirr number",
  "Telebirr account limit exceeded",
  "Telebirr transfer rejected by provider",
];

function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function StatusBadge({ status }: { status: WithdrawalStatus }) {
  if (status === "PAID") {
    return (
      <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
        Paid
      </Badge>
    );
  }
  if (status === "FAILED") {
    return (
      <Badge variant="outline" className="border-destructive/30 bg-destructive/10 text-destructive">
        Failed
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
      Pending
    </Badge>
  );
}

function CopyButton({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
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
      className="inline-flex size-7 items-center justify-center rounded-md border border-surface-border bg-subtle text-copy-muted transition-colors hover:text-copy-primary"
    >
      {copied ? <Check className="size-3.5 text-brand" /> : <Copy className="size-3.5" />}
    </button>
  );
}

export function WithdrawalQueue() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("PENDING");
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [counts, setCounts] = useState<StatusCounts>({
    PENDING: 0,
    PAID: 0,
    FAILED: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [paidTarget, setPaidTarget] = useState<WithdrawalItem | null>(null);
  const [providerRef, setProviderRef] = useState("");
  const [failedTarget, setFailedTarget] = useState<WithdrawalItem | null>(null);
  const [failureReason, setFailureReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const fetchWithdrawals = useCallback(async (status: StatusFilter) => {
    try {
      const res = await fetch(`/api/admin/withdrawals?status=${status}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Failed to load withdrawals.");
      }
      const data = (await res.json()) as {
        withdrawals: WithdrawalItem[];
        counts: StatusCounts;
      };
      setWithdrawals(data.withdrawals);
      setCounts(data.counts);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load withdrawals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/withdrawals?status=${statusFilter}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? "Failed to load withdrawals.");
        }
        return (await res.json()) as {
          withdrawals: WithdrawalItem[];
          counts: StatusCounts;
        };
      })
      .then((data) => {
        if (!active) return;
        setWithdrawals(data.withdrawals);
        setCounts(data.counts);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load withdrawals.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  async function handleMarkPaid(e: FormEvent) {
    e.preventDefault();
    if (!paidTarget) return;
    if (!providerRef.trim()) {
      setModalError("Enter the Telebirr transaction reference.");
      return;
    }

    setSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch(`/api/admin/withdrawals/${paidTarget.id}/mark-paid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerRef: providerRef.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to mark withdrawal paid.");
      }
      toast.success(`Marked ${paidTarget.amountEtb} payout as paid.`);
      setPaidTarget(null);
      setProviderRef("");
      await fetchWithdrawals(statusFilter);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to mark withdrawal paid.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkFailed(e: FormEvent) {
    e.preventDefault();
    if (!failedTarget) return;
    if (!failureReason.trim()) {
      setModalError("Enter a failure reason.");
      return;
    }

    setSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch(`/api/admin/withdrawals/${failedTarget.id}/mark-failed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ failureReason: failureReason.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to mark withdrawal failed.");
      }
      toast.success(`Reversed ${failedTarget.amountEtb} back to creator wallet.`);
      setFailedTarget(null);
      setFailureReason("");
      await fetchWithdrawals(statusFilter);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to mark withdrawal failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={statusFilter}
          onValueChange={(value) => {
            setLoading(true);
            setStatusFilter(value as StatusFilter);
          }}
        >
          <TabsList>
            <TabsTrigger value="PENDING">Pending ({counts.PENDING})</TabsTrigger>
            <TabsTrigger value="PAID">Paid ({counts.PAID})</TabsTrigger>
            <TabsTrigger value="FAILED">Failed ({counts.FAILED})</TabsTrigger>
            <TabsTrigger value="ALL">
              All ({counts.PENDING + counts.PAID + counts.FAILED})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Button asChild variant="outline" className="gap-2 self-start sm:self-auto">
          <a href="/api/admin/reconciliation/export" download>
            <Download className="size-4" />
            Export Reconciliation CSV
          </a>
        </Button>
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-surface-border bg-surface py-16 text-sm text-copy-muted">
          <LoaderCircle className="mr-2 size-4 animate-spin" />
          Loading withdrawal queue...
        </div>
      ) : withdrawals.length === 0 ? (
        <div className="rounded-xl border border-surface-border bg-surface px-6 py-14 text-center">
          <p className="text-sm font-medium text-copy-primary">
            No {statusFilter === "ALL" ? "" : statusFilter.toLowerCase()} withdrawal requests
          </p>
          <p className="mt-1 text-xs text-copy-muted">
            Creator Telebirr payout requests will appear here as soon as they are submitted.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-surface-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-surface-border bg-subtle/60 text-xs font-semibold text-copy-muted">
                <tr>
                  <th className="px-4 py-3">Creator</th>
                  <th className="px-4 py-3">Telebirr Phone</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Requested</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {withdrawals.map((item) => (
                  <tr key={item.id} className="align-middle hover:bg-subtle/30">
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-copy-primary">{item.creatorName}</div>
                      {item.creatorEmail && item.creatorName !== item.creatorEmail ? (
                        <div className="text-xs text-copy-muted">{item.creatorEmail}</div>
                      ) : null}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="inline-flex items-center gap-2 font-mono text-xs text-copy-primary">
                        <span>{item.telebirrPhone}</span>
                        <CopyButton value={item.telebirrPhone} label="Telebirr phone" />
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="inline-flex items-center gap-2 font-semibold tabular-nums text-copy-primary">
                        <span>{item.amountEtb}</span>
                        <CopyButton value={item.amountDecimalEtb} label="ETB amount" />
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-xs text-copy-secondary">
                      <div>{formatTimestamp(item.createdAt)}</div>
                      {item.processedAt ? (
                        <div className="mt-0.5 text-copy-muted">
                          Processed {formatTimestamp(item.processedAt)}
                        </div>
                      ) : null}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        <StatusBadge status={item.status} />
                        {item.providerRef ? (
                          <div className="font-mono text-xs text-copy-muted">
                            Ref: {item.providerRef}
                          </div>
                        ) : null}
                        {item.failureReason ? (
                          <div className="max-w-xs text-xs text-destructive">
                            {item.failureReason}
                          </div>
                        ) : null}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      {item.status === "PENDING" ? (
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            onClick={() => {
                              setModalError(null);
                              setProviderRef("");
                              setPaidTarget(item);
                            }}
                            className="gap-1.5"
                          >
                            <CheckCircle2 className="size-3.5" />
                            Mark Paid
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setModalError(null);
                              setFailureReason("");
                              setFailedTarget(item);
                            }}
                            className="gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10"
                          >
                            <XCircle className="size-3.5" />
                            Mark Failed
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-copy-muted">
                          {item.processedBy?.email ?? "Processed"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(paidTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setPaidTarget(null);
            setModalError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Telebirr Payout</DialogTitle>
            <DialogDescription>
              {paidTarget
                ? `Record the Telebirr transaction reference for ${paidTarget.amountEtb} sent to ${paidTarget.telebirrPhone} (${paidTarget.creatorName}).`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleMarkPaid(e)} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="telebirr-ref" className="text-sm font-medium text-copy-primary">
                Telebirr transaction ID
              </label>
              <Input
                id="telebirr-ref"
                value={providerRef}
                onChange={(e) => setProviderRef(e.target.value)}
                placeholder="e.g. TB92A4F81C02"
                autoFocus
                required
              />
            </div>
            {modalError ? (
              <p className="text-sm text-destructive">{modalError}</p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPaidTarget(null)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                ) : null}
                Mark Paid
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(failedTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setFailedTarget(null);
            setModalError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Withdrawal Failed</DialogTitle>
            <DialogDescription>
              {failedTarget
                ? `Marking this ${failedTarget.amountEtb} request failed will immediately restore the funds to ${failedTarget.creatorName}'s wallet via a PAYOUT_REVERSAL ledger entry.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleMarkFailed(e)} className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {FAILURE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFailureReason(preset)}
                    className="rounded-md border border-surface-border bg-subtle px-2.5 py-1 text-xs text-copy-secondary transition-colors hover:text-copy-primary"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <label htmlFor="failure-reason" className="block text-sm font-medium text-copy-primary">
                Failure reason
              </label>
              <Textarea
                id="failure-reason"
                value={failureReason}
                onChange={(e) => setFailureReason(e.target.value)}
                placeholder="Explain why the Telebirr payout could not be completed..."
                rows={3}
                required
              />
            </div>
            {modalError ? (
              <p className="text-sm text-destructive">{modalError}</p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFailedTarget(null)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={submitting}>
                {submitting ? (
                  <LoaderCircle className="mr-2 size-4 animate-spin" />
                ) : null}
                Mark Failed &amp; Reverse
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
