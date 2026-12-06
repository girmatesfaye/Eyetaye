import assert from "node:assert/strict";
import test from "node:test";
import {
  buildReconciliationCsv,
  escapeCsvCell,
  formatSantimAsDecimalEtb,
  parseDateRangeParams,
  summarizeLedgerEntries,
} from "../lib/ledger/reconciliation";

test("summarizeLedgerEntries computes exact per-type totals and net balances", () => {
  const entries = [
    { entryType: "BRAND_DEPOSIT", amountSantim: 100_000 },
    { entryType: "BRAND_CREDIT", amountSantim: 25_000 },
    { entryType: "BRAND_WITHDRAWAL", amountSantim: -20_000 },
    { entryType: "CREATOR_EARNING", amountSantim: 50_000 },
    { entryType: "PLATFORM_FEE", amountSantim: 5_000 },
    { entryType: "BRAND_REFUND", amountSantim: -45_000 },
    { entryType: "PAYOUT_DEBIT", amountSantim: -30_000 },
    { entryType: "PAYOUT_REVERSAL", amountSantim: 10_000 },
  ];

  const summary = summarizeLedgerEntries(entries);
  const expectedNetSum = entries.reduce((acc, e) => acc + e.amountSantim, 0);

  assert.equal(summary.totalCount, 8);
  assert.equal(summary.netLedgerSumSantim, expectedNetSum);
  assert.equal(summary.netBankBrandFlowSantim, 80_000);
  assert.equal(summary.netTelebirrPayoutSantim, 20_000);
  assert.equal(summary.platformFeeSantim, 5_000);
  assert.equal(summary.creatorLiabilitySantim, 30_000);
  assert.equal(summary.byType.length, 8);
});

test("buildReconciliationCsv includes all 8 entry types and matching SUM(ledger_entries)", () => {
  const csv = buildReconciliationCsv({
    from: "2026-11-01",
    to: "2026-11-30",
    entries: [
      {
        id: "le_1",
        createdAt: new Date("2026-11-15T10:00:00.000Z"),
        entryType: "BRAND_DEPOSIT",
        amountSantim: 50_000,
        campaignId: "camp_1",
        userId: null,
        submissionId: null,
        withdrawalId: null,
        depositRefCode: "DEP-001",
        note: "Bank deposit, verified",
      },
      {
        id: "le_2",
        createdAt: new Date("2026-11-16T12:00:00.000Z"),
        entryType: "PAYOUT_DEBIT",
        amountSantim: -20_000,
        brandId: "brand_1",
        brandRefundRequestId: "refund_1",
        actorId: "admin_1",
        campaignId: null,
        userId: "user_1",
        submissionId: null,
        withdrawalId: "wd_1",
        depositRefCode: null,
        note: "Telebirr withdrawal",
      },
    ],
  });

  assert.match(csv, /BRAND_DEPOSIT,1,50000,500\.00/);
  assert.match(csv, /BRAND_CREDIT,0,0,0\.00/);
  assert.match(csv, /BRAND_WITHDRAWAL,0,0,0\.00/);
  assert.match(csv, /PAYOUT_DEBIT,1,-20000,-200\.00/);
  assert.match(csv, /PAYOUT_REVERSAL,0,0,0\.00/);
  assert.match(csv, /SUM\(ledger_entries\),30000,300\.00/);
  assert.match(csv, /brand_id,brand_refund_request_id,actor_id/);
  assert.match(csv, /brand_1,refund_1,admin_1/);
  assert.match(csv, /"Bank deposit, verified"/);
});

test("formatSantimAsDecimalEtb and escapeCsvCell handle negatives and formulas safely", () => {
  assert.equal(formatSantimAsDecimalEtb(20_005), "200.05");
  assert.equal(formatSantimAsDecimalEtb(-20_000), "-200.00");
  assert.equal(escapeCsvCell("-200.00"), "-200.00");
  assert.equal(escapeCsvCell("=CMD()"), "'=CMD()");
});

test("parseDateRangeParams validates YYYY-MM-DD bounds and ordering", () => {
  const valid = parseDateRangeParams(new URLSearchParams("from=2026-11-01&to=2026-11-30"));
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.fromDate?.toISOString(), "2026-11-01T00:00:00.000Z");
    assert.equal(valid.toDate?.toISOString(), "2026-11-30T23:59:59.999Z");
  }

  const inverted = parseDateRangeParams(new URLSearchParams("from=2026-12-01&to=2026-11-01"));
  assert.equal(inverted.ok, false);

  const bad = parseDateRangeParams(new URLSearchParams("from=not-a-date"));
  assert.equal(bad.ok, false);
});
