import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import {
  createPayoutMethodSchema,
  maskAccountNumber,
  MIN_WITHDRAWAL_SANTIM,
  normalizeBankAccount,
  normalizeEthiopianPhone,
  withdrawRequestSchema,
} from "../lib/ledger/payout-validation";
import { verifyPayoutWebhookSignature } from "../lib/payments/payouts";

test("normalizeEthiopianPhone normalizes valid formats and rejects invalid numbers", () => {
  assert.equal(normalizeEthiopianPhone("0912345678"), "+251912345678");
  assert.equal(normalizeEthiopianPhone("+251 912-345-678"), "+251912345678");
  assert.equal(normalizeEthiopianPhone("251712345678"), "+251712345678");
  assert.equal(normalizeEthiopianPhone("0712345678"), "+251712345678");
  assert.equal(normalizeEthiopianPhone("0112345678"), null);
  assert.equal(normalizeEthiopianPhone("12345"), null);
});

test("normalizeBankAccount validates 8-24 digit bank account numbers", () => {
  assert.equal(normalizeBankAccount("1000 1234 56789"), "1000123456789");
  assert.equal(normalizeBankAccount("1234567"), null);
  assert.equal(normalizeBankAccount("ABC12345678"), null);
});

test("maskAccountNumber preserves only the last 4 characters", () => {
  assert.equal(maskAccountNumber("+251912345678"), "••••5678");
  assert.equal(maskAccountNumber("1000123456789"), "••••6789");
  assert.equal(maskAccountNumber("1234"), "1234");
});

test("createPayoutMethodSchema validates Telebirr, M-PESA, and Bank rules", () => {
  assert.equal(
    createPayoutMethodSchema.safeParse({
      provider: "TELEBIRR",
      accountName: "Abebe Kebede",
      accountNumber: "0912345678",
    }).success,
    true,
  );

  assert.equal(
    createPayoutMethodSchema.safeParse({
      provider: "BANK",
      accountName: "Abebe Kebede",
      accountNumber: "1000123456789",
    }).success,
    false,
  );

  assert.equal(
    createPayoutMethodSchema.safeParse({
      provider: "BANK",
      accountName: "Abebe Kebede",
      accountNumber: "1000123456789",
      bankCode: "946",
    }).success,
    true,
  );
});

test("withdrawRequestSchema enforces integer 200 ETB minimum", () => {
  assert.equal(
    withdrawRequestSchema.safeParse({
      payoutMethodId: "clx1234567890abcdef123456",
      amountSantim: MIN_WITHDRAWAL_SANTIM,
    }).success,
    true,
  );

  assert.equal(
    withdrawRequestSchema.safeParse({
      payoutMethodId: "clx1234567890abcdef123456",
      amountSantim: MIN_WITHDRAWAL_SANTIM - 1,
    }).success,
    false,
  );

  assert.equal(
    withdrawRequestSchema.safeParse({
      payoutMethodId: "clx1234567890abcdef123456",
      amountSantim: 20000.5,
    }).success,
    false,
  );
});

test("verifyPayoutWebhookSignature validates HMAC-SHA256 signatures safely", () => {
  const secret = "test-webhook-secret";
  const body = JSON.stringify({ reference: "wd_123", status: "paid" });
  const sig = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");

  assert.equal(verifyPayoutWebhookSignature(body, sig, secret), true);
  assert.equal(verifyPayoutWebhookSignature(body, `sha256=${sig}`, secret), true);
  assert.equal(verifyPayoutWebhookSignature(body, "deadbeef", secret), false);
  assert.equal(verifyPayoutWebhookSignature(`${body} `, sig, secret), false);
  assert.equal(verifyPayoutWebhookSignature(body, null, secret), false);
});

