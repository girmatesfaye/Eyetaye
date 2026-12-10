"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Download,
  Filter,
  LoaderCircle,
  RefreshCw,
  Scale,
  Smartphone,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, formatEtb } from "@/lib/utils";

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

interface RecentLedgerEntry {
  id: string;
  createdAt: string;
  entryType: string;
  amountSantim: number;
  brandId: string | null;
  brandRefundRequestId: string | null;
  actorId: string | null;
  campaignId: string | null;
  userId: string | null;
  submissionId: string | null;
  withdrawalId: string | null;
  depositRefCode: string | null;
  note: string | null;
}

interface PaginationMeta {
  page: number;
  pageSize: number;
  totalEntries: number;
  totalPages: number;
}

interface EntryTypeMeta {
  label: string;
  category: "inflow" | "outflow" | "internal" | "liability" | "revenue";
  categoryLabel: string;
  description: string;
}

const ENTRY_TYPE_META: Record<string, EntryTypeMeta> = {
  BRAND_DEPOSIT: {
    label: "Brand Deposit",
    category: "inflow",
    categoryLabel: "Bank Inflow (+)",
    description:
      "Funds deposited by a brand (via JamiDev or admin-approved bank transfer) to fund a campaign.",
  },
  BRAND_CREDIT: {
    label: "Brand Wallet Credit",
    category: "internal",
    categoryLabel: "Internal (+/-)",
    description:
      "Positive (+) when closed-campaign leftovers move to a brand's wallet; negative (-) when spent on a new campaign.",
  },
  BRAND_WITHDRAWAL: {
    label: "Brand Bank Withdrawal",
    category: "outflow",
    categoryLabel: "Bank Outflow (-)",
    description:
      "Cash paid out to a brand's bank account when an admin marks a brand refund request as paid.",
  },
  CREATOR_EARNING: {
    label: "Creator Earning",
    category: "liability",
    categoryLabel: "Creator Credit (+)",
    description:
      "Earnings credited to a creator's wallet for approved clip submissions or referral bonuses.",
  },
  PLATFORM_FEE: {
    label: "Platform Fee",
    category: "revenue",
    categoryLabel: "Revenue (+)",
    description: "Platform commission/fee recorded on campaign activity.",
  },
  BRAND_REFUND: {
    label: "Brand Campaign Refund",
    category: "internal",
    categoryLabel: "Campaign Release (-)",
    description:
      "Unspent budget released from a closed campaign so it can be credited to Brand Credit or paid out.",
  },
  PAYOUT_DEBIT: {
    label: "Creator Payout Debit",
    category: "outflow",
    categoryLabel: "Telebirr Outflow (-)",
    description:
      "Amount deducted from a creator's wallet when they request a Telebirr withdrawal.",
  },
  PAYOUT_REVERSAL: {
    label: "Creator Payout Reversal",
    category: "liability",
    categoryLabel: "Reversal (+)",
    description:
      "Funds restored to a creator's wallet when an admin marks a failed Telebirr withdrawal as failed.",
  },
};

function categoryBadgeClass(category: EntryTypeMeta["category"]): string {
  switch (category) {
    case "inflow":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    case "outflow":
      return "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400";
    case "liability":
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400";
    case "revenue":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
    case "internal":
    default:
      return "border-surface-border bg-subtle text-copy-secondary";
  }
}

function formatDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function ReconciliationView() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [summary, setSummary] = useState<ReconciliationSummary | null>(null);
  const [recentEntries, setRecentEntries] = useState<RecentLedgerEntry[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    totalEntries: 0,
    totalPages: 1,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [showGuide, setShowGuide] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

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
    params.set("page", String(currentPage));
    params.set("pageSize", String(pageSize));
    if (selectedType !== "ALL") params.set("entryType", selectedType);
    const qs = params.toString();

    fetch(`/api/admin/reconciliation?${qs}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? "Failed to load reconciliation summary.");
        }
        return (await res.json()) as {
          summary: ReconciliationSummary;
          pagination?: PaginationMeta;
          recentEntries?: RecentLedgerEntry[];
        };
      })
      .then((data) => {
        if (!active) return;
        setSummary(data.summary);
        setRecentEntries(data.recentEntries ?? []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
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
  }, [from, to, currentPage, pageSize, selectedType, reloadTick]);

  const safePage = Math.min(currentPage, pagination.totalPages);
  const startIndex = pagination.totalEntries === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, pagination.totalEntries);

  const pageNumbers = useMemo(() => {
    const pages: Array<number | "ellipsis"> = [];
    const total = pagination.totalPages;
    if (total <= 7) {
      for (let i = 1; i <= total; i += 1) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (safePage > 3) pages.push("ellipsis");
    for (let i = Math.max(2, safePage - 1); i <= Math.min(total - 1, safePage + 1); i += 1) {
      pages.push(i);
    }
    if (safePage < total - 2) pages.push("ellipsis");
    pages.push(total);
    return pages;
  }, [pagination.totalPages, safePage]);

  function selectEntryType(nextType: string) {
    setLoading(true);
    setSelectedType(nextType);
    setCurrentPage(1);
  }

  function applyPreset(days: number | "month" | "all") {
    setLoading(true);
    setCurrentPage(1);
    if (days === "all") {
      setFrom("");
      setTo("");
      return;
    }
    const now = new Date();
    const end = formatDateInput(now);
    if (days === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setFrom(formatDateInput(start));
      setTo(end);
      return;
    }
    const start = new Date(now);
    start.setDate(now.getDate() - (days - 1));
    setFrom(formatDateInput(start));
    setTo(end);
  }

  return (
    <div className="space-y-6">
      {/* Filter & Export Toolbar */}
      <div className="flex flex-col gap-4 rounded-xl border border-surface-border bg-surface p-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="recon-from" className="block text-xs font-medium text-copy-muted">
              From date
            </label>
            <Input
              id="recon-from"
              type="date"
              value={from}
              onChange={(e) => {
                setLoading(true);
                setFrom(e.target.value);
                setCurrentPage(1);
              }}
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
              onChange={(e) => {
                setLoading(true);
                setTo(e.target.value);
                setCurrentPage(1);
              }}
              className="mt-1 w-40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
            <Button type="button" variant="outline" size="sm" onClick={() => applyPreset(7)}>
              7d
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => applyPreset(30)}>
              30d
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("month")}>
              This month
            </Button>
            {(from || to) && (
              <Button type="button" variant="ghost" size="sm" onClick={() => applyPreset("all")}>
                All time
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              setReloadTick((t) => t + 1);
            }}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
            Refresh
          </Button>
          <Button asChild size="sm" className="gap-2">
            <a href={exportUrl} download>
              <Download className="size-4" />
              Export CSV
            </a>
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {loading && !summary ? (
        <div className="flex items-center justify-center rounded-xl border border-surface-border bg-surface py-16 text-sm text-copy-muted">
          <LoaderCircle className="mr-2 size-4 animate-spin" />
          Calculating ledger totals...
        </div>
      ) : summary ? (
        <>
          {/* Top KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between text-xs font-medium text-copy-muted">
                <span>Net Brand Bank Flow</span>
                <Building2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="mt-2 text-xl font-bold tabular-nums text-copy-primary">
                {formatEtb(summary.netBankBrandFlowSantim)}
              </p>
              <p className="mt-1 text-[11px] text-copy-muted">
                BRAND_DEPOSIT + BRAND_WITHDRAWAL
              </p>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between text-xs font-medium text-copy-muted">
                <span>Net Telebirr Payouts Out</span>
                <Smartphone className="size-4 text-rose-600 dark:text-rose-400" />
              </div>
              <p className="mt-2 text-xl font-bold tabular-nums text-copy-primary">
                {formatEtb(summary.netTelebirrPayoutSantim)}
              </p>
              <p className="mt-1 text-[11px] text-copy-muted">
                -(PAYOUT_DEBIT + PAYOUT_REVERSAL)
              </p>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between text-xs font-medium text-copy-muted">
                <span>Unwithdrawn Creator Liability</span>
                <Wallet className="size-4 text-sky-600 dark:text-sky-400" />
              </div>
              <p className="mt-2 text-xl font-bold tabular-nums text-copy-primary">
                {formatEtb(summary.creatorLiabilitySantim)}
              </p>
              <p className="mt-1 text-[11px] text-copy-muted">
                EARNING + PAYOUT_DEBIT + REVERSAL
              </p>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between text-xs font-medium text-copy-muted">
                <span>Platform Fee Revenue</span>
                <Coins className="size-4 text-amber-600 dark:text-amber-400" />
              </div>
              <p className="mt-2 text-xl font-bold tabular-nums text-copy-primary">
                {formatEtb(summary.platformFeeSantim)}
              </p>
              <p className="mt-1 text-[11px] text-copy-muted">
                Total PLATFORM_FEE entries
              </p>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface p-4">
              <div className="flex items-center justify-between text-xs font-medium text-copy-muted">
                <span>Net Ledger Sum</span>
                <Scale className="size-4 text-brand" />
              </div>
              <p className="mt-2 text-xl font-bold tabular-nums text-copy-primary">
                {formatEtb(summary.netLedgerSumSantim)}
              </p>
              <p className="mt-1 text-[11px] text-copy-muted">
                Across {summary.totalCount} total ledger entries
              </p>
            </div>
          </div>

          {/* Totals by Entry Type + Entry Type Reference */}
          <div className="overflow-hidden rounded-xl border border-surface-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-copy-primary">
                  Totals by Ledger Entry Type
                </h2>
                <p className="text-xs text-copy-muted">
                  Click any row to filter the recent ledger entries below.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowGuide((v) => !v)}
                className="gap-1.5 text-xs text-copy-secondary"
              >
                <BookOpen className="size-3.5" />
                {showGuide ? "Hide descriptions" : "Show descriptions"}
                {showGuide ? (
                  <ChevronUp className="size-3.5" />
                ) : (
                  <ChevronDown className="size-3.5" />
                )}
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-surface-border bg-subtle/60 text-xs font-semibold text-copy-muted">
                  <tr>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Flow</th>
                    <th className="px-4 py-2.5 text-right">Count</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {summary.byType.map((row) => {
                    const meta = ENTRY_TYPE_META[row.entryType];
                    const isSelected = selectedType === row.entryType;
                    const isPositive = row.totalSantim > 0;
                    const isNegative = row.totalSantim < 0;

                    return (
                      <tr
                        key={row.entryType}
                        onClick={() =>
                          selectEntryType(
                            selectedType === row.entryType ? "ALL" : row.entryType,
                          )
                        }
                        className={cn(
                          "cursor-pointer transition-colors hover:bg-subtle/50",
                          isSelected && "bg-brand-soft/40",
                        )}
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-copy-primary">
                              {meta?.label ?? row.entryType}
                            </span>
                            <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-copy-muted">
                              {row.entryType}
                            </code>
                          </div>
                          {showGuide && meta ? (
                            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-copy-muted">
                              {meta.description}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          {meta ? (
                            <Badge
                              variant="outline"
                              className={cn("text-[11px] font-medium", categoryBadgeClass(meta.category))}
                            >
                              {meta.categoryLabel}
                            </Badge>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-right align-top tabular-nums text-copy-secondary">
                          {row.count}
                        </td>
                        <td
                          className={cn(
                            "px-4 py-3 text-right align-top font-semibold tabular-nums whitespace-nowrap",
                            isPositive && "text-emerald-700 dark:text-emerald-400",
                            isNegative && "text-rose-700 dark:text-rose-400",
                            !isPositive && !isNegative && "text-copy-muted",
                          )}
                        >
                          {formatEtb(row.totalSantim)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t border-surface-border bg-subtle/40 text-sm font-semibold">
                  <tr>
                    <td className="px-4 py-3 text-copy-primary" colSpan={2}>
                      SUM(ledger_entries)
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-copy-primary">
                      {summary.totalCount}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-copy-primary">
                      {formatEtb(summary.netLedgerSumSantim)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Ledger Entries */}
          <div className="overflow-hidden rounded-xl border border-surface-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Filter className="size-4 text-copy-muted" />
                <h2 className="text-sm font-semibold text-copy-primary">
                  Ledger Entries
                </h2>
                <Badge variant="outline" className="text-xs tabular-nums">
                  {pagination.totalEntries === 0
                    ? "0 entries"
                    : `${startIndex}–${endIndex} of ${pagination.totalEntries}`}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={selectedType === "ALL" ? "default" : "outline"}
                  onClick={() => selectEntryType("ALL")}
                  className="h-7 px-2.5 text-xs"
                >
                  All
                </Button>
                {summary.byType
                  .filter((t) => t.count > 0)
                  .map((t) => (
                    <Button
                      key={t.entryType}
                      type="button"
                      size="sm"
                      variant={selectedType === t.entryType ? "default" : "outline"}
                      onClick={() =>
                        selectEntryType(
                          selectedType === t.entryType ? "ALL" : t.entryType,
                        )
                      }
                      className="h-7 px-2.5 font-mono text-[11px]"
                    >
                      {t.entryType} ({t.count})
                    </Button>
                  ))}
              </div>
            </div>

            {recentEntries.length === 0 ? (
              <div className="py-10 text-center text-sm text-copy-muted">
                No ledger entries match the current filter.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-surface-border bg-subtle/60 text-xs font-semibold text-copy-muted">
                      <tr>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Type</th>
                        <th className="px-4 py-2.5">Note / Reference</th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {recentEntries.map((entry) => {
                        const meta = ENTRY_TYPE_META[entry.entryType];
                        const isPositive = entry.amountSantim > 0;
                        const isNegative = entry.amountSantim < 0;

                        return (
                          <tr key={entry.id} className="hover:bg-subtle/40">
                            <td className="px-4 py-2.5 text-xs whitespace-nowrap text-copy-muted tabular-nums">
                              {new Date(entry.createdAt).toLocaleString()}
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "font-mono text-[11px]",
                                  meta ? categoryBadgeClass(meta.category) : "",
                                )}
                              >
                                {entry.entryType}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5 text-xs text-copy-secondary">
                              <div>{entry.note ?? "—"}</div>
                              {entry.depositRefCode ? (
                                <div className="mt-0.5 font-mono text-[11px] text-copy-muted">
                                  Ref: {entry.depositRefCode}
                                </div>
                              ) : null}
                            </td>
                            <td
                              className={cn(
                                "px-4 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap",
                                isPositive && "text-emerald-700 dark:text-emerald-400",
                                isNegative && "text-rose-700 dark:text-rose-400",
                              )}
                            >
                              <span className="inline-flex items-center gap-1">
                                {isPositive ? (
                                  <ArrowDownLeft className="size-3.5" />
                                ) : isNegative ? (
                                  <ArrowUpRight className="size-3.5" />
                                ) : null}
                                {formatEtb(entry.amountSantim)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer */}
                <div className="flex flex-col gap-3 border-t border-surface-border bg-subtle/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 text-xs text-copy-muted">
                    <span>
                      Page <strong className="font-semibold text-copy-primary">{safePage}</strong> of{" "}
                      <strong className="font-semibold text-copy-primary">{pagination.totalPages}</strong>
                    </span>
                    <label className="inline-flex items-center gap-1.5">
                      <span>Rows</span>
                      <select
                        aria-label="Rows per page"
                        value={pageSize}
                        onChange={(event) => {
                          setLoading(true);
                          setPageSize(Number(event.target.value));
                          setCurrentPage(1);
                        }}
                        className="h-7 rounded-md border border-surface-border bg-base px-2 text-xs font-semibold text-copy-primary outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>
                    </label>
                  </div>

                  <nav aria-label="Ledger entries pagination" className="flex flex-wrap items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={safePage <= 1 || loading}
                      onClick={() => {
                        setLoading(true);
                        setCurrentPage(safePage - 1);
                      }}
                    >
                      <ChevronLeft className="size-4" aria-hidden="true" />
                      Previous
                    </Button>

                    {pageNumbers.map((item, idx) =>
                      item === "ellipsis" ? (
                        <span key={`ellipsis-${idx}`} className="px-2 text-xs text-copy-muted" aria-hidden="true">
                          …
                        </span>
                      ) : (
                        <Button
                          key={item}
                          type="button"
                          size="sm"
                          variant={item === safePage ? "default" : "outline"}
                          aria-current={item === safePage ? "page" : undefined}
                          disabled={loading}
                          onClick={() => {
                            if (item === safePage) return;
                            setLoading(true);
                            setCurrentPage(item);
                          }}
                          className="min-w-8 px-2.5 tabular-nums"
                        >
                          {item}
                        </Button>
                      ),
                    )}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={safePage >= pagination.totalPages || loading}
                      onClick={() => {
                        setLoading(true);
                        setCurrentPage(safePage + 1);
                      }}
                    >
                      Next
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </Button>
                  </nav>
                </div>
              </>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
