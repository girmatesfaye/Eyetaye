"use client";

import { useEffect, useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatEtb } from "@/lib/utils";

interface LedgerTypeSummary {
  entryType: string;
  count: number;
  totalSantim: number;
}

interface ReconciliationSummary {
  byType: LedgerTypeSummary[];
  totalCount: number;
  netLedgerSumSantim: number;
  netBankBrandFlowSantim: number;
  netTelebirrPayoutSantim: number;
  platformFeeSantim: number;
  creatorLiabilitySantim: number;
}

export function ReconciliationView() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [summary, setSummary] = useState<ReconciliationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const exportUrl = (() => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const qs = params.toString();
    return `/api/admin/reconciliation/export${qs ? `?${qs}` : ""}`;
  })();

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const qs = params.toString();

    fetch(`/api/admin/reconciliation${qs ? `?${qs}` : ""}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? "Failed to load reconciliation summary.");
        }
        return (await res.json()) as { summary: ReconciliationSummary };
      })
      .then((data) => {
        if (!active) return;
        setSummary(data.summary);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load reconciliation summary.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [from, to]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="recon-from" className="block text-xs font-medium text-copy-muted">
              From date
            </label>
            <Input
              id="recon-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1 w-40"
            />
          </div>
          <div>
            <label htmlFor="recon-to" className="block text-xs font-medium text-copy-muted">
              To date
            </label>
            <Input
              id="recon-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1 w-40"
            />
          </div>
          {(from || to) ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              Clear
            </Button>
          ) : null}
        </div>

        <Button asChild className="gap-2 self-start sm:self-auto">
          <a href={exportUrl} download>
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

      {loading || !summary ? (
        <div className="flex items-center justify-center rounded-xl border border-surface-border bg-surface py-16 text-sm text-copy-muted">
          <LoaderCircle className="mr-2 size-4 animate-spin" />
          Calculating ledger totals...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-surface-border bg-surface">
            <div className="border-b border-surface-border px-4 py-3">
              <h2 className="text-sm font-semibold text-copy-primary">
                Totals by Ledger Entry Type
              </h2>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-surface-border bg-subtle/60 text-xs font-semibold text-copy-muted">
                <tr>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Count</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {summary.byType.map((row) => (
                  <tr key={row.entryType}>
                    <td className="px-4 py-2.5 font-mono text-xs text-copy-primary">
                      {row.entryType}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-copy-secondary">
                      {row.count}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium tabular-nums text-copy-primary">
                      {formatEtb(row.totalSantim)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-surface-border bg-surface p-5 space-y-4">
            <h2 className="text-sm font-semibold text-copy-primary">
              Net Bank &amp; Telebirr Accounting
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-surface-border pb-2">
                <dt className="text-copy-secondary">SUM(ledger_entries)</dt>
                <dd className="font-semibold tabular-nums text-copy-primary">
                  {formatEtb(summary.netLedgerSumSantim)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-surface-border pb-2">
                <dt className="text-copy-secondary">Net Brand Bank Flow</dt>
                <dd className="font-semibold tabular-nums text-copy-primary">
                  {formatEtb(summary.netBankBrandFlowSantim)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-surface-border pb-2">
                <dt className="text-copy-secondary">Net Telebirr Payouts Out</dt>
                <dd className="font-semibold tabular-nums text-copy-primary">
                  {formatEtb(summary.netTelebirrPayoutSantim)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-surface-border pb-2">
                <dt className="text-copy-secondary">Platform Fee Revenue</dt>
                <dd className="font-semibold tabular-nums text-copy-primary">
                  {formatEtb(summary.platformFeeSantim)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-copy-secondary">Unwithdrawn Creator Liability</dt>
                <dd className="font-semibold tabular-nums text-copy-primary">
                  {formatEtb(summary.creatorLiabilitySantim)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
