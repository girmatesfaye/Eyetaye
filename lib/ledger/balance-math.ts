export interface CreatorWalletBalance {
  availableSantim: number;
  totalEarnedSantim: number;
}

export interface LedgerSumRow {
  entryType: string;
  amountSantim: number;
}

/**
 * Computes creator wallet balances from aggregated ledger rows
 * using integer santim arithmetic.
 */
export function computeCreatorWalletBalance(
  ledgerRows: readonly LedgerSumRow[],
): CreatorWalletBalance {
  let totalEarnedSantim = 0;

  for (const row of ledgerRows) {
    if (row.entryType === "CREATOR_EARNING") {
      totalEarnedSantim += row.amountSantim;
    }
  }

  return {
    availableSantim: totalEarnedSantim,
    totalEarnedSantim,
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
