// Unit tests for pure manual transfer proof helpers and system setting defaults.
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBankReceiptLookupUrl,
  formatTransferChannelLabel,
  isSafeHttpUrl,
  normalizeBankTransactionId,
} from "@/lib/brand/transfer-proof";
import {
  isValidSettingValue,
  SYSCODES,
  SYSTEM_SETTING_DEFINITIONS,
} from "@/lib/system-settings-shared";

// Verifies transaction ID normalization strips whitespace and uppercases consistently.
test("normalizeBankTransactionId trims spaces and uppercases", () => {
  assert.equal(normalizeBankTransactionId("  ft24345 abc12 "), "FT24345ABC12");
  assert.equal(normalizeBankTransactionId("telebirr-9981"), "TELEBIRR-9981");
});

// Verifies 1-click bank receipt portal URLs for Telebirr, CBE, and unsupported channels.
test("buildBankReceiptLookupUrl builds official portal URLs for Telebirr and CBE", () => {
  assert.equal(
    buildBankReceiptLookupUrl("TELEBIRR", " BHG812345 "),
    "https://transactioninfo.ethiotelecom.et/receipt/BHG812345",
  );
  assert.equal(
    buildBankReceiptLookupUrl("CBE", "FT24345ABC12", "1000123456789"),
    "https://apps.cbe.com.et:100/?id=FT24345ABC1223456789",
  );
  assert.equal(
    buildBankReceiptLookupUrl("CBE", "FT24345ABC12", "1234"),
    "https://apps.cbe.com.et:100/",
  );
  assert.equal(buildBankReceiptLookupUrl("DASHEN", "TX12345"), null);
});

// Verifies channel label formatting and safe HTTP/HTTPS URL checks.
test("formatTransferChannelLabel and isSafeHttpUrl handle valid and invalid inputs", () => {
  assert.equal(formatTransferChannelLabel("CBE"), "Commercial Bank of Ethiopia (CBE)");
  assert.equal(formatTransferChannelLabel("CUSTOM"), "CUSTOM");
  assert.equal(isSafeHttpUrl("https://apps.cbe.com.et:100/?id=123"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl(null), false);
});

// Verifies TRUSTED_MANUAL_TRANSFER_ENABLED follows the SystemSetting default-off ("0") contract.
test("TRUSTED_MANUAL_TRANSFER_ENABLED defaults to 0 and accepts 0 or 1", () => {
  const def = SYSTEM_SETTING_DEFINITIONS[SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED];
  assert.equal(def.defaultValue, "0");
  assert.equal(isValidSettingValue(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED, "0"), true);
  assert.equal(isValidSettingValue(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED, "1"), true);
  assert.equal(isValidSettingValue(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED, "2"), false);
});

