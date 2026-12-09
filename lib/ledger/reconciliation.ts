export const LEDGER_ENTRY_TYPES = [
  "BRAND_DEPOSIT",
  "BRAND_CREDIT",
  "BRAND_WITHDRAWAL",
  "CREATOR_EARNING",
  "PLATFORM_FEE",
  "BRAND_REFUND",
  "PAYOUT_DEBIT",
  "PAYOUT_REVERSAL",
] as const;

export type LedgerEntryTypeValue = (typeof LEDGER_ENTRY_TYPES)[number];

export interface ReconciliationEntryInput {
  id: string;
  createdAt: Date | string;
  entryType: string;
  amountSantim: number;
  brandId?: string | null;
  brandRefundRequestId?: string | null;
  actorId?: string | null;
  campaignId: string | null;
  userId: string | null;
  submissionId: string | null;
  withdrawalId: string | null;
  depositRefCode: string | null;
  note: string | null;
}

export interface LedgerTypeSummary {
  entryType: LedgerEntryTypeValue;
  count: number;
  totalSantim: number;
}

export interface ReconciliationSummary {
  byType: LedgerTypeSummary[];
  totalCount: number;
  netLedgerSumSantim: number;
  netBankBrandFlowSantim: number;
  netTelebirrPayoutSantim: number;
  platformFeeSantim: number;
  creatorLiabilitySantim: number;
}

/**
 * Formats an integer santim value into a fixed 2-decimal ETB string
 * using integer division/modulo so no floating-point error occurs.
 */
export function formatSantimAsDecimalEtb(santim: number): string {
  const sign = santim < 0 ? "-" : "";
  const abs = Math.abs(santim);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}

export function summarizeLedgerEntries(
  entries: readonly Pick<ReconciliationEntryInput, "entryType" | "amountSantim">[],
): ReconciliationSummary {
  const counts = new Map<LedgerEntryTypeValue, number>();
  const totals = new Map<LedgerEntryTypeValue, number>();

  for (const type of LEDGER_ENTRY_TYPES) {
    counts.set(type, 0);
    totals.set(type, 0);
  }

  let netLedgerSumSantim = 0;

  for (const entry of entries) {
    netLedgerSumSantim += entry.amountSantim;
    if (counts.has(entry.entryType as LedgerEntryTypeValue)) {
      const key = entry.entryType as LedgerEntryTypeValue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      totals.set(key, (totals.get(key) ?? 0) + entry.amountSantim);
    }
  }

  const byType: LedgerTypeSummary[] = LEDGER_ENTRY_TYPES.map((entryType) => ({
    entryType,
    count: counts.get(entryType) ?? 0,
    totalSantim: totals.get(entryType) ?? 0,
  }));

  const brandDeposit = totals.get("BRAND_DEPOSIT") ?? 0;
  const brandWithdrawal = totals.get("BRAND_WITHDRAWAL") ?? 0;
  const creatorEarning = totals.get("CREATOR_EARNING") ?? 0;
  const platformFee = totals.get("PLATFORM_FEE") ?? 0;
  const payoutDebit = totals.get("PAYOUT_DEBIT") ?? 0;
  const payoutReversal = totals.get("PAYOUT_REVERSAL") ?? 0;

  return {
    byType,
    totalCount: entries.length,
    netLedgerSumSantim,
    netBankBrandFlowSantim: brandDeposit + brandWithdrawal,
    netTelebirrPayoutSantim: -(payoutDebit + payoutReversal),
    platformFeeSantim: platformFee,
    creatorLiabilitySantim: creatorEarning + payoutDebit + payoutReversal,
  };
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "number") {
    return String(value);
  }
  // Neutralize spreadsheet formula prefixes on text cells (allow signed decimal numbers)
  const isNumericText = /^-?\d+(\.\d+)?$/.test(value);
  const safe =
    !isNumericText && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;

  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function csvRow(cells: Array<string | number | null | undefined>): string {
  return cells.map(escapeCsvCell).join(",");
}

export function parseDateRangeParams(searchParams: URLSearchParams):
  | {
      ok: true;
      fromRaw: string | null;
      toRaw: string | null;
      fromDate: Date | null;
      toDate: Date | null;
    }
  | { ok: false; error: string } {
  const fromRaw = searchParams.get("from")?.trim() || null;
  const toRaw = searchParams.get("to")?.trim() || null;

  const parseBound = (raw: string, bound: "start" | "end"): Date | null => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const suffix = bound === "start" ? "T00:00:00.000Z" : "T23:59:59.999Z";
      const parsed = new Date(`${raw}${suffix}`);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const fromDate = fromRaw ? parseBound(fromRaw, "start") : null;
  if (fromRaw && !fromDate) {
    return { ok: false, error: "Invalid 'from' date parameter." };
  }

  const toDate = toRaw ? parseBound(toRaw, "end") : null;
  if (toRaw && !toDate) {
    return { ok: false, error: "Invalid 'to' date parameter." };
  }

  if (fromDate && toDate && fromDate > toDate) {
    return { ok: false, error: "'from' date must be on or before 'to' date." };
  }

  return { ok: true, fromRaw, toRaw, fromDate, toDate };
}

export function buildReconciliationCsv(params: {
  entries: readonly ReconciliationEntryInput[];
  from?: string | null;
  to?: string | null;
}): string {
  const summary = summarizeLedgerEntries(params.entries);
  const lines: string[] = [];

  lines.push(csvRow(["EYETAYE Ledger Reconciliation Export"]));
  lines.push(csvRow(["Date Filter From", params.from ?? "ALL", "Date Filter To", params.to ?? "ALL"]));
  lines.push("");

  lines.push(csvRow(["Summary By Entry Type"]));
  lines.push(csvRow(["entry_type", "entry_count", "total_santim", "total_etb"]));
  for (const row of summary.byType) {
    lines.push(
      csvRow([
        row.entryType,
        row.count,
        row.totalSantim,
        formatSantimAsDecimalEtb(row.totalSantim),
      ]),
    );
  }
  lines.push("");

  lines.push(csvRow(["Net Bank & Telebirr Totals"]));
  lines.push(csvRow(["metric", "amount_santim", "amount_etb"]));
  lines.push(
    csvRow([
      "SUM(ledger_entries)",
      summary.netLedgerSumSantim,
      formatSantimAsDecimalEtb(summary.netLedgerSumSantim),
    ]),
  );
  lines.push(
    csvRow([
      "Net Brand Bank Flow (BRAND_DEPOSIT + BRAND_WITHDRAWAL)",
      summary.netBankBrandFlowSantim,
      formatSantimAsDecimalEtb(summary.netBankBrandFlowSantim),
    ]),
  );
  lines.push(
    csvRow([
      "Net Telebirr Payouts Out (-(PAYOUT_DEBIT + PAYOUT_REVERSAL))",
      summary.netTelebirrPayoutSantim,
      formatSantimAsDecimalEtb(summary.netTelebirrPayoutSantim),
    ]),
  );
  lines.push(
    csvRow([
      "Platform Fee Revenue (PLATFORM_FEE)",
      summary.platformFeeSantim,
      formatSantimAsDecimalEtb(summary.platformFeeSantim),
    ]),
  );
  lines.push(
    csvRow([
      "Unwithdrawn Creator Liability (CREATOR_EARNING + PAYOUT_DEBIT + PAYOUT_REVERSAL)",
      summary.creatorLiabilitySantim,
      formatSantimAsDecimalEtb(summary.creatorLiabilitySantim),
    ]),
  );
  lines.push("");

  lines.push(csvRow(["Ledger Entries"]));
  lines.push(
    csvRow([
      "id",
      "created_at",
      "entry_type",
      "amount_santim",
      "amount_etb",
      "campaign_id",
      "brand_id",
      "brand_refund_request_id",
      "actor_id",
      "user_id",
      "submission_id",
      "withdrawal_id",
      "deposit_ref_code",
      "note",
    ]),
  );

  for (const entry of params.entries) {
    const createdIso =
      entry.createdAt instanceof Date
        ? entry.createdAt.toISOString()
        : entry.createdAt;
    lines.push(
      csvRow([
        entry.id,
        createdIso,
        entry.entryType,
        entry.amountSantim,
        formatSantimAsDecimalEtb(entry.amountSantim),
        entry.campaignId,
        entry.brandId,
        entry.brandRefundRequestId,
        entry.actorId,
        entry.userId,
        entry.submissionId,
        entry.withdrawalId,
        entry.depositRefCode,
        entry.note,
      ]),
    );
  }

  return `${lines.join("\r\n")}\r\n`;
}
