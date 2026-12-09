import assert from "node:assert/strict";
import test from "node:test";
import {
  isCampaignFeeLocked,
  resolveCampaignFeeOnLockEvent,
} from "../lib/campaigns/fee-lock";

test("unsubmitted, unfunded DRAFT is unlocked until first funding, submission, or publish", () => {
  assert.equal(
    isCampaignFeeLocked({
      status: "DRAFT",
      reviewStatus: "DRAFT",
      hasExistingFunding: false,
    }),
    false,
  );
});

test("bank funding before submission locks the live rate and subsequent submission preserves it", () => {
  // Draft created at 0%, global rate later changes to 5% before bank deposit is verified.
  const onDeposit = resolveCampaignFeeOnLockEvent(
    {
      status: "DRAFT",
      reviewStatus: "DRAFT",
      hasExistingFunding: false,
      currentFeePercent: 0,
    },
    5,
  );
  assert.deepEqual(onDeposit, { platformFeePercent: 5, didLockNow: true });

  // Global rate later changes to 10%, then brand submits the already-funded draft.
  const onSubmitAfterFunding = resolveCampaignFeeOnLockEvent(
    {
      status: "DRAFT",
      reviewStatus: "DRAFT",
      hasExistingFunding: true,
      currentFeePercent: onDeposit.platformFeePercent,
    },
    10,
  );
  assert.deepEqual(onSubmitAfterFunding, {
    platformFeePercent: 5,
    didLockNow: false,
  });
});

test("first submission locks live rate and CHANGES_REQUESTED resubmission preserves it", () => {
  // Draft created at 0%, global rate changes to 5% before first submit.
  const onFirstSubmit = resolveCampaignFeeOnLockEvent(
    {
      status: "DRAFT",
      reviewStatus: "DRAFT",
      hasExistingFunding: false,
      currentFeePercent: 0,
    },
    5,
  );
  assert.deepEqual(onFirstSubmit, { platformFeePercent: 5, didLockNow: true });

  // Admin requests changes, global rate rises to 10%, brand resubmits.
  const onResubmit = resolveCampaignFeeOnLockEvent(
    {
      status: "DRAFT",
      reviewStatus: "CHANGES_REQUESTED",
      hasExistingFunding: false,
      currentFeePercent: onFirstSubmit.platformFeePercent,
    },
    10,
  );
  assert.deepEqual(onResubmit, { platformFeePercent: 5, didLockNow: false });
});

test("direct admin publish locks live rate if unlocked, and preserves locked rate if already submitted/funded", () => {
  // Unlocked draft published directly captures live rate.
  const onDirectPublish = resolveCampaignFeeOnLockEvent(
    {
      status: "DRAFT",
      reviewStatus: "DRAFT",
      hasExistingFunding: false,
      currentFeePercent: 10,
    },
    0,
  );
  assert.deepEqual(onDirectPublish, { platformFeePercent: 0, didLockNow: true });

  // Previously submitted and funded campaign at 0% keeps 0% on publish even after global rate changes to 10%.
  const onPublishAfterLock = resolveCampaignFeeOnLockEvent(
    {
      status: "DRAFT",
      reviewStatus: "APPROVED",
      hasExistingFunding: true,
      currentFeePercent: 0,
    },
    10,
  );
  assert.deepEqual(onPublishAfterLock, {
    platformFeePercent: 0,
    didLockNow: false,
  });
});

