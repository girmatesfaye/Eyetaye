Read `context/architecture-context.md` before starting.

Implement the creator clip submission flow with strict OAuth ownership verification, 24-hour window enforcement, and baseline view capture.

## Implementation

1. **API Route (`POST /api/campaigns/[id]/submissions`):**
   - Require authenticated, non-banned creator with `telebirrPhone` set.
   - Validate campaign is `LIVE`, `NOW() < endsAt`, and remaining budget > 0.
   - Detect platform (`TIKTOK`, `INSTAGRAM`, `YOUTUBE`) and extract `platformPostId` from `postUrl`.
   - Verify creator has an active `SocialAccount` for that platform.
   - Enforce `maxSubsPerDay` for this creator on this campaign and reject duplicate `(campaignId, platformPostId)`.
   - Call `SocialStatsClient.fetchPostStats(...)` using the creator's encrypted OAuth token:
     - Confirm `stats.ownerId === socialAccount.platformUserId` (rejects stolen links).
     - Confirm `publishedAt` is within the last 24 hours.
     - Save `baselineViews = stats.views`.
   - Create `Submission` with status `PENDING_REVIEW` and `payoutSantim = 0`.
2. **Creator UI (`/clips` and submission modal on `/campaigns/[id]`):**
   - Submission modal: URL input, auto-detected platform badge, linked account selector, and readiness checklist (warns if OAuth or Telebirr phone is missing).
   - **My Clips (`/clips`):** Lists all submissions grouped by status (`Pending Review`, `Approved`, `Rejected` with visible written reason + Appeal button, `Settled` with final views & ETB earned).

## Check When Done

- Submitting a post from an unlinked or someone else's account fails with `403`.
- Posts older than 24 hours or exceeding `maxSubsPerDay` are rejected with clear messages.
- `baselineViews` is recorded at submission time so only post-submission views count.
- `PENDING_REVIEW` and `REJECTED` clips always display `0 ETB`.
- `npm run build` passes.
