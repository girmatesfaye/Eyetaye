import test from "node:test";
import assert from "node:assert/strict";
import { formatEtb } from "../lib/utils";
import { escapeTelegramHtml } from "../lib/telegram/escape-html";
import { publicCampaignAvailabilityWhere } from "../lib/campaigns/availability";

 test("formats ETB with English numerals", () => {
  assert.equal(formatEtb(20000), "200 ETB");
  assert.equal(formatEtb(123456), "1,234.56 ETB");
});

test("escapes Telegram HTML variable text", () => {
  assert.equal(escapeTelegramHtml(`Brand <"One" & Two>`), "Brand &lt;&quot;One&quot; &amp; Two&gt;");
});

test("public availability requires live and future campaigns", () => {
  const now = new Date("2026-11-29T12:00:00Z");
  assert.deepEqual(publicCampaignAvailabilityWhere(now), {
    status: "LIVE",
    endsAt: { gt: now },
  });
});
