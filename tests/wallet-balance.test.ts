import test from "node:test";
import assert from "node:assert/strict";
import {
  computeCreatorWalletBalance,
  parseEtbToSantim,
} from "../lib/ledger/balance-math";

test("computeCreatorWalletBalance sums CREATOR_EARNING rows and ignores other entry types", () => {
  const result = computeCreatorWalletBalance([
    { entryType: "CREATOR_EARNING", amountSantim: 150_000 }, // 1,500 ETB
    { entryType: "CREATOR_EARNING", amountSantim: 50_000 }, // 500 ETB
    { entryType: "PLATFORM_FEE", amountSantim: 15_000 }, // ignored
    { entryType: "BRAND_DEPOSIT", amountSantim: 100_000 }, // ignored
  ]);

  assert.equal(result.totalEarnedSantim, 200_000);
  assert.equal(result.availableSantim, 200_000);
});

test("computeCreatorWalletBalance returns zero when no CREATOR_EARNING rows exist", () => {
  const result = computeCreatorWalletBalance([]);
  assert.equal(result.totalEarnedSantim, 0);
  assert.equal(result.availableSantim, 0);
  assert.equal(result.pendingWithdrawalSantim, 0);
  assert.equal(result.totalPaidSantim, 0);
});

test("computeCreatorWalletBalance applies PAYOUT_DEBIT, PAYOUT_REVERSAL, and withdrawal aggregates", () => {
  const result = computeCreatorWalletBalance(
    [
      { entryType: "CREATOR_EARNING", amountSantim: 100_000 },
      { entryType: "PAYOUT_DEBIT", amountSantim: -30_000 },
      { entryType: "PAYOUT_DEBIT", amountSantim: -20_000 },
      { entryType: "PAYOUT_REVERSAL", amountSantim: 20_000 },
    ],
    [
      { status: "PAID", amountSantim: 30_000 },
      { status: "FAILED", amountSantim: 20_000 },
      { status: "PROCESSING", amountSantim: 10_000 },
    ],
  );

  assert.equal(result.totalEarnedSantim, 100_000);
  assert.equal(result.availableSantim, 70_000);
  assert.equal(result.totalPaidSantim, 30_000);
  assert.equal(result.pendingWithdrawalSantim, 10_000);
});

test("parseEtbToSantim parses integer and decimal ETB without float drift", () => {
  assert.equal(parseEtbToSantim("200"), 20_000);
  assert.equal(parseEtbToSantim("1,250.5"), 125_050);
  assert.equal(parseEtbToSantim("19.99"), 1_999);
  assert.equal(parseEtbToSantim("0"), null);
  assert.equal(parseEtbToSantim("-200"), null);
  assert.equal(parseEtbToSantim("10.123"), null);
  assert.equal(parseEtbToSantim("abc"), null);
});
