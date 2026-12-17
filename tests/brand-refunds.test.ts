import assert from "node:assert/strict";
import test from "node:test";
import { shouldAutoCreditLeftover } from "../lib/brand/refunds-math";

test("auto-credit leftover is eligible only for closed, uncredited campaigns", () => {
  const closedAt = new Date("2026-11-01T10:00:00Z");

  assert.equal(
    shouldAutoCreditLeftover({
      closedAt,
      alreadyCredited: false,
    }),
    true,
  );

  assert.equal(
    shouldAutoCreditLeftover({
      closedAt,
      alreadyCredited: true,
    }),
    false,
  );

  assert.equal(
    shouldAutoCreditLeftover({
      closedAt: null,
      alreadyCredited: false,
    }),
    false,
  );
});
