import assert from "node:assert/strict";
import test from "node:test";
import {
  campaignReferencesArraySchema,
  MAX_CAMPAIGN_REFERENCES,
  MAX_REFERENCE_LABEL_LENGTH,
  MAX_REFERENCE_URL_LENGTH,
  resolveBioLinkPatch,
  resolveBioLinkState,
  safeHttpsUrl,
} from "../lib/campaigns/references";
import {
  createEmptyBrandCampaignForm,
  formFromBrandCampaign,
} from "../lib/brand/campaign-form";

test("resolveBioLinkState requires HTTPS URL when enabled and clears URL when disabled", () => {
  assert.deepEqual(
    resolveBioLinkState({ requiresBioLink: false, bioLinkUrl: null }),
    { ok: true, requiresBioLink: false, bioLinkUrl: null },
  );

  // Disabling clears any supplied URL.
  assert.deepEqual(
    resolveBioLinkState({ requiresBioLink: false, bioLinkUrl: "https://example.com/app" }),
    { ok: true, requiresBioLink: false, bioLinkUrl: null },
  );

  assert.equal(
    resolveBioLinkState({ requiresBioLink: true, bioLinkUrl: "" }).ok,
    false,
  );
  assert.equal(
    resolveBioLinkState({ requiresBioLink: true, bioLinkUrl: "http://example.com" }).ok,
    false,
  );
  assert.equal(
    resolveBioLinkState({ requiresBioLink: true, bioLinkUrl: "javascript:alert(1)" }).ok,
    false,
  );

  assert.deepEqual(
    resolveBioLinkState({ requiresBioLink: true, bioLinkUrl: "  https://example.com/download  " }),
    { ok: true, requiresBioLink: true, bioLinkUrl: "https://example.com/download" },
  );
});

test("resolveBioLinkPatch validates effective state and clears URL on disable", () => {
  // Enabling without a URL fails.
  assert.equal(
    resolveBioLinkPatch(
      { requiresBioLink: false, bioLinkUrl: null },
      { requiresBioLink: true },
    ).ok,
    false,
  );

  // Enabling with a valid HTTPS URL succeeds.
  assert.deepEqual(
    resolveBioLinkPatch(
      { requiresBioLink: false, bioLinkUrl: null },
      { requiresBioLink: true, bioLinkUrl: "https://example.com/bio" },
    ),
    { ok: true, requiresBioLink: true, bioLinkUrl: "https://example.com/bio" },
  );

  // Disabling clears the previously stored URL.
  assert.deepEqual(
    resolveBioLinkPatch(
      { requiresBioLink: true, bioLinkUrl: "https://example.com/bio" },
      { requiresBioLink: false },
    ),
    { ok: true, requiresBioLink: false, bioLinkUrl: null },
  );

  // Patching other fields preserves an already-enabled bio link.
  assert.deepEqual(
    resolveBioLinkPatch(
      { requiresBioLink: true, bioLinkUrl: "https://example.com/bio" },
      {},
    ),
    { ok: true, requiresBioLink: true, bioLinkUrl: "https://example.com/bio" },
  );
});

test("campaignReferencesArraySchema enforces HTTPS URLs, label bounds, order, and 10-item limit", () => {
  const valid = campaignReferencesArraySchema.safeParse([
    { label: "  Product Page  ", url: "https://example.com/product" },
    { label: "Script Notes", url: "https://docs.example.com/script" },
  ]);
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.deepEqual(valid.data, [
      { label: "Product Page", url: "https://example.com/product" },
      { label: "Script Notes", url: "https://docs.example.com/script" },
    ]);
  }

  // Empty / whitespace-only label rejected.
  assert.equal(
    campaignReferencesArraySchema.safeParse([{ label: "   ", url: "https://example.com" }]).success,
    false,
  );

  // Overlong label (>80 chars) rejected.
  assert.equal(
    campaignReferencesArraySchema.safeParse([
      { label: "a".repeat(MAX_REFERENCE_LABEL_LENGTH + 1), url: "https://example.com" },
    ]).success,
    false,
  );

  // Non-HTTPS URL rejected.
  assert.equal(
    campaignReferencesArraySchema.safeParse([
      { label: "Insecure", url: "http://example.com/page" },
    ]).success,
    false,
  );

  // Overlong URL (>2048 chars) rejected.
  assert.equal(
    campaignReferencesArraySchema.safeParse([
      {
        label: "Long URL",
        url: `https://example.com/${"a".repeat(MAX_REFERENCE_URL_LENGTH)}`,
      },
    ]).success,
    false,
  );

  // More than 10 references rejected.
  const eleven = Array.from({ length: MAX_CAMPAIGN_REFERENCES + 1 }, (_, i) => ({
    label: `Ref ${i + 1}`,
    url: `https://example.com/${i + 1}`,
  }));
  assert.equal(campaignReferencesArraySchema.safeParse(eleven).success, false);
});

test("safeHttpsUrl only permits valid HTTPS URLs within length bounds", () => {
  assert.equal(safeHttpsUrl("https://example.com/path"), "https://example.com/path");
  assert.equal(safeHttpsUrl("http://example.com/path"), null);
  assert.equal(safeHttpsUrl("javascript:alert(1)"), null);
  assert.equal(safeHttpsUrl("not-a-url"), null);
  assert.equal(safeHttpsUrl(null), null);
});

test("brand campaign form helpers default bio-link off and preserve ordered references", () => {
  const empty = createEmptyBrandCampaignForm();
  assert.equal(empty.requiresBioLink, false);
  assert.equal(empty.bioLinkUrl, "");
  assert.deepEqual(empty.references, []);

  const hydrated = formFromBrandCampaign({
    id: "cmp_1",
    title: "Test Campaign",
    brief: "Campaign brief text",
    assetsUrl: null,
    exampleVideoUrl: null,
    coverImageUrl: null,
    type: "CLIPPING",
    moderationMode: "MANUAL",
    budgetSantim: 100_000,
    cpmSantim: 1_000,
    flatFeeSantim: 0,
    minViews: 1000,
    capPerPostSantim: null,
    capPerCreatorSantim: null,
    maxSubsPerDay: null,
    categories: [],
    languages: [],
    platforms: ["TIKTOK"],
    dosRules: [],
    dontsRules: [],
    requiresBioLink: true,
    bioLinkUrl: "https://example.com/app",
    references: [
      { label: "First", url: "https://example.com/1", position: 0 },
      { label: "Second", url: "https://example.com/2", position: 1 },
    ],
    endsAt: new Date(Date.now() + 86_400_000).toISOString(),
    rightsConfirmedAt: null,
  });

  assert.equal(hydrated.requiresBioLink, true);
  assert.equal(hydrated.bioLinkUrl, "https://example.com/app");
  assert.deepEqual(hydrated.references, [
    { label: "First", url: "https://example.com/1" },
    { label: "Second", url: "https://example.com/2" },
  ]);
});

