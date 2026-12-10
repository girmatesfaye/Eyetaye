import assert from "node:assert/strict";
import test from "node:test";
import { NextResponse } from "next/server";
import { computeSubmissionVerifiedViews } from "../lib/brand/campaigns-math";
import { handleBrandCreatorsGet } from "../lib/brand/creators-http";
import {
  aggregateBrandCreators,
  brandCreatorsQuerySchema,
  type BrandCreatorSubmissionInput,
} from "../lib/brand/creators-math";
import {
  listBrandCreatorsWithDeps,
  type BrandCreatorsServiceDeps,
} from "../lib/brand/creators-service";

function makeSubmission(
  overrides: Partial<BrandCreatorSubmissionInput> = {},
): BrandCreatorSubmissionInput {
  return {
    userId: "user_1",
    campaignId: "camp_1",
    platform: "TIKTOK",
    status: "APPROVED",
    baselineViews: 100,
    finalViews: 1_100,
    submittedAt: new Date("2026-12-01T10:00:00.000Z"),
    user: {
      id: "user_1",
      name: "Abebe Bikila",
      username: "abebe",
    },
    socialAccount: {
      platform: "TIKTOK",
      handle: "@abebe.clips",
    },
    ...overrides,
  };
}

test("computeSubmissionVerifiedViews counts only APPROVED/SETTLED non-negative views", () => {
  assert.equal(
    computeSubmissionVerifiedViews({
      status: "PENDING_REVIEW",
      baselineViews: 0,
      finalViews: 5000,
    }),
    0,
  );
  assert.equal(
    computeSubmissionVerifiedViews({
      status: "REJECTED",
      baselineViews: 0,
      finalViews: 5000,
    }),
    0,
  );
  assert.equal(
    computeSubmissionVerifiedViews({
      status: "APPROVED",
      baselineViews: 100,
      finalViews: null,
    }),
    0,
  );
  assert.equal(
    computeSubmissionVerifiedViews({
      status: "SETTLED",
      baselineViews: 500,
      finalViews: 300,
    }),
    0,
  );
  assert.equal(
    computeSubmissionVerifiedViews({
      status: "APPROVED",
      baselineViews: null,
      finalViews: 2500,
    }),
    2500,
  );
  assert.equal(
    computeSubmissionVerifiedViews({
      status: "SETTLED",
      baselineViews: 200,
      finalViews: 2500,
    }),
    2300,
  );
});

test("aggregateBrandCreators merges multiple submissions per creator and deduplicates platforms/handles", () => {
  const result = aggregateBrandCreators(
    [
      makeSubmission({
        campaignId: "camp_1",
        platform: "TIKTOK",
        status: "SETTLED",
        baselineViews: 100,
        finalViews: 1_100,
        submittedAt: new Date("2026-12-01T10:00:00.000Z"),
        socialAccount: { platform: "TIKTOK", handle: "@Abebe.Clips" },
      }),
      makeSubmission({
        campaignId: "camp_1",
        platform: "TIKTOK",
        status: "PENDING_REVIEW",
        baselineViews: 0,
        finalViews: 9_999,
        submittedAt: new Date("2026-12-03T10:00:00.000Z"),
        socialAccount: { platform: "TIKTOK", handle: "abebe.clips" },
      }),
      makeSubmission({
        campaignId: "camp_2",
        platform: "INSTAGRAM",
        status: "REJECTED",
        baselineViews: 0,
        finalViews: 4_000,
        submittedAt: new Date("2026-12-02T10:00:00.000Z"),
        socialAccount: { platform: "INSTAGRAM", handle: "abebe_ig" },
      }),
    ],
    { sort: "verifiedViews", page: 1, pageSize: 25 },
  );

  assert.equal(result.summary.uniqueCreators, 1);
  assert.equal(result.summary.totalSubmissions, 3);
  assert.equal(result.summary.verifiedViews, 1_000);
  assert.equal(result.creators.length, 1);

  const row = result.creators[0];
  assert.equal(row.creatorId, "user_1");
  assert.equal(row.displayName, "Abebe Bikila");
  assert.equal(row.campaignCount, 2);
  assert.equal(row.totalSubmissions, 3);
  assert.equal(row.approvedSubmissions, 1);
  assert.equal(row.verifiedViews, 1_000);
  assert.equal(row.latestSubmittedAt, "2026-12-03T10:00:00.000Z");
  assert.deepEqual(row.platforms, ["TIKTOK", "INSTAGRAM"]);
  assert.equal(row.handles.length, 2);
  assert.equal(row.profileHref, "/u/Abebe.Clips");
});

test("aggregateBrandCreators sorts deterministically and paginates without changing summary", () => {
  const result = aggregateBrandCreators(
    [
      makeSubmission({
        userId: "u_b",
        user: { id: "u_b", name: "Creator B", username: "b" },
        status: "APPROVED",
        baselineViews: 0,
        finalViews: 500,
        submittedAt: new Date("2026-12-02T00:00:00.000Z"),
      }),
      makeSubmission({
        userId: "u_a",
        user: { id: "u_a", name: "Creator A", username: "a" },
        status: "APPROVED",
        baselineViews: 0,
        finalViews: 500,
        submittedAt: new Date("2026-12-02T00:00:00.000Z"),
      }),
      makeSubmission({
        userId: "u_c",
        user: { id: "u_c", name: "Creator C", username: "c" },
        status: "APPROVED",
        baselineViews: 0,
        finalViews: 1_200,
        submittedAt: new Date("2026-12-01T00:00:00.000Z"),
      }),
    ],
    { sort: "verifiedViews", page: 1, pageSize: 2 },
  );

  assert.equal(result.summary.uniqueCreators, 3);
  assert.equal(result.summary.verifiedViews, 2_200);
  assert.equal(result.pagination.totalItems, 3);
  assert.equal(result.pagination.totalPages, 2);
  assert.deepEqual(
    result.creators.map((c) => c.creatorId),
    ["u_c", "u_a"],
  );

  const byActivity = aggregateBrandCreators(
    [
      makeSubmission({
        userId: "u_old_high",
        user: { id: "u_old_high", name: "Old High", username: null },
        status: "APPROVED",
        baselineViews: 0,
        finalViews: 9_000,
        submittedAt: new Date("2026-12-01T00:00:00.000Z"),
      }),
      makeSubmission({
        userId: "u_new_zero",
        user: { id: "u_new_zero", name: "New Zero", username: null },
        status: "PENDING_REVIEW",
        baselineViews: 0,
        finalViews: 0,
        submittedAt: new Date("2026-12-05T00:00:00.000Z"),
      }),
    ],
    { sort: "latestActivity", page: 1, pageSize: 25 },
  );

  assert.deepEqual(
    byActivity.creators.map((c) => c.creatorId),
    ["u_new_zero", "u_old_high"],
  );
});

test("aggregateBrandCreators excludes private fields and rejects unsafe profile handles", () => {
  const result = aggregateBrandCreators(
    [
      makeSubmission({
        socialAccount: {
          platform: "TIKTOK",
          handle: "https://evil.example/phish",
        },
      }),
    ],
    { sort: "verifiedViews", page: 1, pageSize: 25 },
  );

  const row = result.creators[0];
  assert.equal(row.profileHref, null);

  const keys = Object.keys(row);
  for (const forbidden of [
    "email",
    "telebirrPhone",
    "telegramChatId",
    "telegramUsername",
    "passwordHash",
    "accessTokenEnc",
    "payoutSantim",
    "adminNote",
  ]) {
    assert.equal(keys.includes(forbidden), false);
  }
});

test("brandCreatorsQuerySchema validates filters and rejects malformed inputs", () => {
  const valid = brandCreatorsQuerySchema.safeParse({
    campaignId: "camp_123",
    platform: "YOUTUBE",
    sort: "latestActivity",
    page: "2",
    pageSize: "10",
  });
  assert.equal(valid.success, true);

  assert.equal(
    brandCreatorsQuerySchema.safeParse({ platform: "SNAPCHAT" }).success,
    false,
  );
  assert.equal(
    brandCreatorsQuerySchema.safeParse({ page: "0" }).success,
    false,
  );
  assert.equal(
    brandCreatorsQuerySchema.safeParse({ pageSize: "100" }).success,
    false,
  );
  assert.equal(
    brandCreatorsQuerySchema.safeParse({ sort: "payout" }).success,
    false,
  );
});


test("listBrandCreatorsWithDeps returns empty result when user has no brand memberships", async () => {
  let queriedSummary = false;
  const deps: BrandCreatorsServiceDeps = {
    getAuthorizedBrandIds: async () => [],
    getBrandCampaigns: async () => [],
    getRosterSummary: async () => {
      queriedSummary = true;
      return { uniqueCreators: 0, totalSubmissions: 0, verifiedViews: 0 };
    },
    getRosterPage: async () => [],
    getPageCreatorIdentities: async () => [],
    getPageCreatorHandles: async () => [],
  };

  const result = await listBrandCreatorsWithDeps("brand_user_1", {}, deps);
  assert.equal(queriedSummary, false);
  assert.deepEqual(result, {
    creators: [],
    summary: { uniqueCreators: 0, totalSubmissions: 0, verifiedViews: 0 },
    pagination: { page: 1, pageSize: 25, totalItems: 0, totalPages: 0 },
    campaigns: [],
  });
});

test("listBrandCreatorsWithDeps blocks out-of-scope campaignId without querying submissions", async () => {
  let queriedSummary = false;
  let queriedPage = false;
  const deps: BrandCreatorsServiceDeps = {
    getAuthorizedBrandIds: async () => ["brand_1"],
    getBrandCampaigns: async () => [{ id: "camp_owned", title: "Owned Campaign" }],
    getRosterSummary: async () => {
      queriedSummary = true;
      return { uniqueCreators: 1, totalSubmissions: 1, verifiedViews: 100 };
    },
    getRosterPage: async () => {
      queriedPage = true;
      return [];
    },
    getPageCreatorIdentities: async () => [],
    getPageCreatorHandles: async () => [],
  };

  const result = await listBrandCreatorsWithDeps(
    "brand_user_1",
    { campaignId: "camp_other_brand" },
    deps,
  );
  assert.equal(queriedSummary, false);
  assert.equal(queriedPage, false);
  assert.equal(result.creators.length, 0);
  assert.equal(result.summary.uniqueCreators, 0);
  assert.deepEqual(result.campaigns, [{ id: "camp_owned", title: "Owned Campaign" }]);
});

test("listBrandCreatorsWithDeps fetches identities/handles only for the selected page and preserves full summary", async () => {
  let identityIdsArg: string[] = [];
  let handleIdsArg: string[] = [];
  let handleBrandIdsArg: string[] = [];
  let summaryFiltersArg: Record<string, unknown> = {};
  let pageFiltersArg: Record<string, unknown> = {};

  const deps: BrandCreatorsServiceDeps = {
    getAuthorizedBrandIds: async () => ["brand_1"],
    getBrandCampaigns: async () => [{ id: "camp_1", title: "Campaign 1" }],
    getRosterSummary: async (_brandIds, filters) => {
      summaryFiltersArg = filters;
      return { uniqueCreators: 3, totalSubmissions: 8, verifiedViews: 12_000 };
    },
    getRosterPage: async (_brandIds, filters) => {
      pageFiltersArg = filters;
      return [
        {
          creatorId: "u_3",
          campaignCount: 1,
          totalSubmissions: 2,
          approvedSubmissions: 1,
          verifiedViews: 500,
          latestSubmittedAt: new Date("2026-12-04T00:00:00.000Z"),
          platforms: ["TIKTOK"],
        },
      ];
    },
    getPageCreatorIdentities: async (ids) => {
      identityIdsArg = ids;
      return [{ id: "u_3", name: "Creator Three", username: "c3" }];
    },
    getPageCreatorHandles: async (ids, brandIds) => {
      handleIdsArg = ids;
      handleBrandIdsArg = brandIds;
      return [
        {
          userId: "u_3",
          socialAccount: { platform: "TIKTOK", handle: "@c3.tok" },
        },
      ];
    },
  };

  const result = await listBrandCreatorsWithDeps(
    "brand_user_1",
    { campaignId: "camp_1", platform: "TIKTOK", sort: "latestActivity", page: 2, pageSize: 2 },
    deps,
  );

  assert.deepEqual(identityIdsArg, ["u_3"]);
  assert.deepEqual(handleIdsArg, ["u_3"]);
  assert.deepEqual(handleBrandIdsArg, ["brand_1"]);
  assert.deepEqual(summaryFiltersArg, { campaignId: "camp_1", platform: "TIKTOK" });
  assert.equal(pageFiltersArg.page, 2);
  assert.equal(pageFiltersArg.pageSize, 2);
  assert.equal(pageFiltersArg.sort, "latestActivity");

  assert.deepEqual(result.summary, {
    uniqueCreators: 3,
    totalSubmissions: 8,
    verifiedViews: 12_000,
  });
  assert.deepEqual(result.pagination, {
    page: 2,
    pageSize: 2,
    totalItems: 3,
    totalPages: 2,
  });
  assert.equal(result.creators.length, 1);
  assert.equal(result.creators[0].creatorId, "u_3");
  assert.equal(result.creators[0].displayName, "Creator Three");
  assert.equal(result.creators[0].profileHref, "/u/c3.tok");
});

test("handleBrandCreatorsGet enforces brand auth, validates query params, and sets private no-store cache header", async () => {
  const unauthRes = await handleBrandCreatorsGet(
    new Request("http://localhost/api/brand/creators"),
    {
      requireBrandApi: async () => ({
        session: null,
        response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
      }),
      listBrandCreators: async () => {
        throw new Error("should not be called");
      },
      errorResponse: () => NextResponse.json({ error: "fail" }, { status: 500 }),
    },
  );
  assert.equal(unauthRes.status, 401);

  const badQueryRes = await handleBrandCreatorsGet(
    new Request("http://localhost/api/brand/creators?platform=SNAPCHAT"),
    {
      requireBrandApi: async () => ({
        session: { userId: "brand_user_1" },
        response: null,
      }),
      listBrandCreators: async () => {
        throw new Error("should not be called");
      },
      errorResponse: () => NextResponse.json({ error: "fail" }, { status: 500 }),
    },
  );
  assert.equal(badQueryRes.status, 400);

  let calledWithUser = "";
  let calledWithPlatform: string | undefined;
  const okRes = await handleBrandCreatorsGet(
    new Request("http://localhost/api/brand/creators?platform=YOUTUBE&page=2&pageSize=10"),
    {
      requireBrandApi: async () => ({
        session: { userId: "brand_user_1" },
        response: null,
      }),
      listBrandCreators: async (userId, filters) => {
        calledWithUser = userId;
        calledWithPlatform = filters.platform;
        return {
          creators: [],
          summary: { uniqueCreators: 0, totalSubmissions: 0, verifiedViews: 0 },
          pagination: { page: 2, pageSize: 10, totalItems: 0, totalPages: 0 },
          campaigns: [],
        };
      },
      errorResponse: () => NextResponse.json({ error: "fail" }, { status: 500 }),
    },
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get("Cache-Control"), "private, no-store");
  assert.equal(calledWithUser, "brand_user_1");
  assert.equal(calledWithPlatform, "YOUTUBE");
});
