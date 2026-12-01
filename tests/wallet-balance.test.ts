import test from "node:test";
import assert from "node:assert/strict";
import {
  MIN_WITHDRAWAL_SANTIM,
  computeCreatorWalletBalance,
  parseEtbToSantim,
} from "../lib/ledger/balance-math";

test("MIN_WITHDRAWAL_SANTIM is 200 ETB (20000 santim)", () => {
  assert.equal(MIN_WITHDRAWAL_SANTIM, 20_000);
});

test("computeCreatorWalletBalance computes available, earned, paid, and pending balances", () => {
  const result = computeCreatorWalletBalance(
    [
      { entryType: "CREATOR_EARNING", amountSantim: 150_000 }, // 1,500 ETB
      { entryType: "CREATOR_EARNING", amountSantim: 50_000 }, // 500 ETB
      { entryType: "PAYOUT_DEBIT", amountSantim: -80_000 }, // -800 ETB
      { entryType: "PAYOUT_DEBIT", amountSantim: -30_000 }, // -300 ETB
      { entryType: "PAYOUT_REVERSAL", amountSantim: 30_000 }, // +300 ETB reversed
      { entryType: "PLATFORM_FEE", amountSantim: 15_000 }, // ignored
    ],
    [
      { status: "PAID", amountSantim: 50_000 },
      { status: "PENDING", amountSantim: 30_000 },
      { status: "FAILED", amountSantim: 30_000 }, // ignored
    ],
  );

  assert.equal(result.totalEarnedSantim, 200_000);
  assert.equal(result.availableSantim, 120_000); // 200k + 30k - 110k
  assert.equal(result.totalPaidSantim, 50_000);
  assert.equal(result.pendingWithdrawalSantim, 30_000);
});

test("computeCreatorWalletBalance handles positive-stored PAYOUT_DEBIT via abs()", () => {
  const result = computeCreatorWalletBalance(
    [
      { entryType: "CREATOR_EARNING", amountSantim: 50_000 },
      { entryType: "PAYOUT_DEBIT", amountSantim: 20_000 },
    ],
    [],
  );
  assert.equal(result.availableSantim, 30_000);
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
