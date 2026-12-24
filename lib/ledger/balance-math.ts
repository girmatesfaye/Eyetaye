export interface CreatorWalletBalance {
  availableSantim: number;
  totalEarnedSantim: number;
  pendingWithdrawalSantim: number;
  totalPaidSantim: number;
}

export interface LedgerSumRow {
  entryType: string;
  amountSantim: number;
}

export interface WithdrawalSumRow {
  status: string;
  amountSantim: number;
}

/**
 * Computes creator wallet balances from aggregated ledger rows and withdrawal
 * status totals using integer santim arithmetic.
 */
export function computeCreatorWalletBalance(
  ledgerRows: readonly LedgerSumRow[],
  withdrawalRows: readonly WithdrawalSumRow[] = [],
): CreatorWalletBalance {
  let totalEarnedSantim = 0;
  let totalReversalsSantim = 0;
  let totalDebitsAbsSantim = 0;

  for (const row of ledgerRows) {
    if (row.entryType === "CREATOR_EARNING") {
      totalEarnedSantim += row.amountSantim;
    } else if (row.entryType === "PAYOUT_REVERSAL") {
      totalReversalsSantim += row.amountSantim;
    } else if (row.entryType === "PAYOUT_DEBIT") {
      totalDebitsAbsSantim += Math.abs(row.amountSantim);
    }
  }

  let pendingWithdrawalSantim = 0;
  let totalPaidSantim = 0;

  for (const row of withdrawalRows) {
    if (row.status === "PENDING" || row.status === "PROCESSING") {
      pendingWithdrawalSantim += row.amountSantim;
    } else if (row.status === "PAID") {
      totalPaidSantim += row.amountSantim;
    }
  }

  return {
    availableSantim: totalEarnedSantim + totalReversalsSantim - totalDebitsAbsSantim,
    totalEarnedSantim,
    pendingWithdrawalSantim,
    totalPaidSantim,
  };
}

/**
 * Parses an ETB amount string (e.g. "200", "1,250.50") into integer santim
 * without floating-point arithmetic. Returns null if invalid or > 2 decimals.
 */
export function parseEtbToSantim(raw: string): number | null {
  const cleaned = raw.trim().replaceAll(",", "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }

  const [wholePart, fracPart = ""] = cleaned.split(".");
  const wholeSantim = Number.parseInt(wholePart, 10) * 100;
  const fracSantim = Number.parseInt(fracPart.padEnd(2, "0"), 10);
  const total = wholeSantim + fracSantim;

  if (!Number.isSafeInteger(total) || total <= 0) {
    return null;
  }

  return total;
}
