Read `context/architecture-context.md` before starting.

Implement OAuth account linking and encrypted token storage for TikTok, Instagram Reels, and YouTube Shorts.

## Implementation

1. **Token Encryption (`lib/crypto.ts`):**
   - Implement AES-256-GCM `encrypt(text)` and `decrypt(payload)` using `TOKEN_ENCRYPTION_KEY` from env.
2. **OAuth Routes (`app/api/oauth/[platform]/`):**
   - `GET /api/oauth/[platform]/start` — Generates CSRF `state` cookie and redirects to TikTok, Meta (Instagram), or Google (YouTube) OAuth consent screen with read-only profile + video/analytics scopes.
   - `GET /api/oauth/[platform]/callback` — Validates `state`, exchanges code for tokens, fetches `platformUserId` and `handle`, checks uniqueness of `(platform, platformUserId)`, encrypts tokens, and upserts `SocialAccount`.
   - `DELETE /api/social-accounts/[id]` — Unlinks an account (only if owned by current user and has no `APPROVED`/`PENDING_REVIEW` submissions in a `LIVE` campaign).
3. **Platform Clients (`lib/social/`):**
   - `tiktok.ts`, `instagram.ts`, `youtube.ts` — Shared interface `SocialStatsClient` with:
     - `parsePostId(url: string): string | null`
     - `fetchPostStats(account, postId): Promise<{ ownerId: string; views: number; etSharePct: number | null; publishedAt: Date }>`
     - `refreshAccessToken(account)`
4. **UI (Connected Accounts section in `/profile`):**
   - Cards for TikTok, Instagram Reels (with note that a Professional account is required), and YouTube Shorts showing connected handle or "Connect" CTA.

## Check When Done

- Tokens are stored encrypted in `social_accounts` and never returned to the client.
- Attempting to link a social account already claimed by another user returns a clear `409 Conflict` error.
- `SocialStatsClient` interface is implemented for all three platforms.
- `npm run build` passes.
