export const MIN_WITHDRAWAL_SANTIM = 20_000; // 200 ETB

export interface CreatorWalletBalance {
  availableSantim: number;
  totalEarnedSantim: number;
  totalPaidSantim: number;
  pendingWithdrawalSantim: number;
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
 * Computes creator wallet balances from aggregated ledger and withdrawal rows
 * using integer santim arithmetic.
 *
 * `availableSantim = SUM(CREATOR_EARNING + PAYOUT_REVERSAL - abs(PAYOUT_DEBIT))`
 */
export function computeCreatorWalletBalance(
  ledgerRows: readonly LedgerSumRow[],
  withdrawalRows: readonly WithdrawalSumRow[],
): CreatorWalletBalance {
  let totalEarnedSantim = 0;
  let reversalSantim = 0;
  let payoutDebitAbsSantim = 0;

  for (const row of ledgerRows) {
    if (row.entryType === "CREATOR_EARNING") {
      totalEarnedSantim += row.amountSantim;
    } else if (row.entryType === "PAYOUT_REVERSAL") {
      reversalSantim += row.amountSantim;
    } else if (row.entryType === "PAYOUT_DEBIT") {
      payoutDebitAbsSantim += Math.abs(row.amountSantim);
    }
  }

  let totalPaidSantim = 0;
  let pendingWithdrawalSantim = 0;

  for (const row of withdrawalRows) {
    if (row.status === "PAID") {
      totalPaidSantim += row.amountSantim;
    } else if (row.status === "PENDING") {
      pendingWithdrawalSantim += row.amountSantim;
    }
  }

  return {
    availableSantim: totalEarnedSantim + reversalSantim - payoutDebitAbsSantim,
    totalEarnedSantim,
    totalPaidSantim,
    pendingWithdrawalSantim,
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
