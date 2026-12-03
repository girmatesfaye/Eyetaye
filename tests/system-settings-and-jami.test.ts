// Unit tests for JamiDev webhook HMAC signature verification, token helpers, and SystemSetting defaults.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import {
  isJamiLiveToken,
  verifyJamiWebhookSignature,
} from "../lib/payments/jami";
import {
  SYSCODES,
  SYSTEM_SETTING_DEFINITIONS,
} from "../lib/system-settings";

test("SYSTEM_SETTING_DEFINITIONS registers JAMI_BRAND_CHECKOUT_ENABLED with default 0", () => {
  const def = SYSTEM_SETTING_DEFINITIONS[SYSCODES.JAMI_BRAND_CHECKOUT_ENABLED];
  assert.equal(def.syscode, "JAMI_BRAND_CHECKOUT_ENABLED");
  assert.equal(def.defaultValue, "0");
});

test("isJamiLiveToken distinguishes live and sandbox tokens", () => {
  assert.equal(isJamiLiveToken("jamidev_live_abc123"), true);
  assert.equal(isJamiLiveToken("jamidev_test_abc123"), false);
  assert.equal(isJamiLiveToken(""), false);
});

test("verifyJamiWebhookSignature accepts valid HMAC-SHA256 signatures and rejects tampering", () => {
  const secret = "whsec_test_secret_12345";
  const rawBody = JSON.stringify({
    type: "order.completed",
    livemode: false,
    data: { orderId: "ord_1", amount: 50000 },
  });
  const timestamp = "1792143667";
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");

  const header = `t=${timestamp},v1=${sig}`;

  assert.equal(verifyJamiWebhookSignature(rawBody, header, secret), true);
  assert.equal(
    verifyJamiWebhookSignature(`${rawBody} `, header, secret),
    false,
  );
  assert.equal(
    verifyJamiWebhookSignature(rawBody, header, "wrong_secret"),
    false,
  );
  assert.equal(verifyJamiWebhookSignature(rawBody, null, secret), false);
  assert.equal(verifyJamiWebhookSignature(rawBody, "t=123", secret), false);
});

