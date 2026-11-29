# Progress Tracker

Update this file whenever the current phase, active feature, or implementation state changes.

## Current Phase

- Phase 0: Project Setup & Foundation

## Current Goal

- Implement and verify Feature 12 admin moderation and appeals.

## Completed

- Product architecture, target Creator/Brand/Admin flows, English-only branding, and spec roadmap documented.
- `feature-specs/01-design-system.md`: Tailwind Sage/Pine light/dark tokens, English typography, theme provider, shadcn/ui primitives, Lucide, and ETB formatter.
- Feature 01 implementation verified in code: theme tokens/provider, typography, UI primitives, and ETB formatter are present; production build passed in the prior implementation session.
- Feature 02 baseline implementation: English-only creator/admin shells and placeholder routes are present. This is not the final role-aware shell: the creator logout control is disabled and the brand shell is not implemented.
- English-only migration: removed runtime locale dictionaries, provider, cookie handling, and language controls; revised project and downstream feature documentation. Preserved campaign content-language targeting separately from interface language.
- Feature 03 brand schema implementation: added `BRAND`, brand memberships, campaign ownership, campaign review lifecycle, regenerated Prisma Client, and added a data-preserving follow-up migration. Prisma validation, lint, TypeScript, and production build pass.
- Feature 04 auth foundation: HTTP-only JWT sessions, bcrypt passwords, Telegram HMAC verification, Zod input validation, login registration and logout routes, brand owner transactions, Admin TOTP verification, role route protection, and English auth pages implemented.
- Admin bootstrap: added an env-driven `npm run seed:admin` command that provisions the required TOTP setup, preserves an active admin secret on reruns, and refuses to promote existing creator/brand accounts. Seeded the initial admin; database verification confirms `ADMIN`, verified email, and enabled TOTP. Added `npm run admin:totp-setup` to write the existing setup URI to a git-ignored file with owner-only permissions for authenticator enrollment, and production-disabled `npm run admin:totp-code` for local development sign-in without an authenticator app.
- Feature 05 creator profile: profile APIs, Ethiopian Telebirr phone normalization, category/language preferences, linked social-account status, Telegram link-token generation, and the session-dismissible Telegram banner are implemented. Lint, TypeScript, and production build pass; no Prisma migration was needed.
- Feature 06 social OAuth foundation: AES-256-GCM token encryption, TikTok/Instagram/YouTube OAuth start and callback routes, encrypted token upserts, provider stats/refresh clients, uniqueness conflict handling, ownership-safe unlink protection, and profile Connect cards implemented. Profile API no longer returns masked token fields. Lint, strict TypeScript, Prisma generation, and the Next.js 16 production build pass.
- TikTok OAuth now generates an S256 PKCE verifier/challenge, stores the verifier in an HTTP-only short-lived cookie, and sends `code_verifier` during token exchange. The local development server was restarted and is serving the updated implementation at port 3000.
- Database migrations applied successfully on 2026-11-28: `20261127170000_init`, `20261128090224_auth_email_verification`, and `20261128120000_brand_workspaces_and_campaign_review`. `prisma migrate status` reports the database schema is up to date.
- Auth verification on 2026-11-28: a temporary creator account was successfully registered through `/api/auth/register`, then authenticated through `/api/auth/login` with the same password. Both requests returned `200`; the bcrypt hash was present and session payload returned `CREATOR`. The temporary account was removed afterward.
- Feature 07 pg-boss worker setup: installed `pg-boss` and `dotenv`, added cached typed queue helpers in `lib/queue.ts`, added four typed queue payloads, created the standalone `worker/index.ts` process and `npm run worker` script, registered all queues and the 15-minute campaign settlement cron, and added an admin-only test enqueue route. Live PostgreSQL startup, real test-job pickup, stub logging, and SIGINT shutdown behavior were verified; lint, strict TypeScript, and production build pass.
- Feature 08 Telegram bot and alerts: added a secret-token-verified webhook, deep-link creator account linking, English `/campaigns`, `/earnings`, and `/stop` commands, Telegram sendMessage and inline keyboard support, direct clip/payout notification helpers, targeted duplicate-safe campaign broadcasts, delivery status tracking, blocked-chat opt-outs, and 25-msg/s-throttling via `pg-boss`. Strict TypeScript and the Next.js 16 production build pass.
- Feature 09 admin campaign management: added admin campaign listing/creation/editing, brand-visible review decisions, requested-change resubmission, immutable idempotent `BRAND_DEPOSIT` entries, rights/funding/approval publish guards, campaign-keyed Telegram broadcast enqueueing, and the admin campaign register with ETB inputs and public report-link copy. Admin API routes require an ADMIN session with verified 2FA. Migration `20261128150000_admin_campaign_review_operations` is applied; Prisma status is up to date. TypeScript, lint, and production build pass (lint retains one existing profile-settings warning).
- Runtime verification on 2026-11-28: applied the database migrations, regenerated Prisma Client, and restarted Next.js. `/profile` redirects unauthenticated users normally, `/api/admin/campaigns` returns `401` for unauthenticated requests, and the stale `submittedBy` Prisma validation error is cleared. Production build and migration status pass.
- Feature 10 creator discovery and campaign detail: added public `GET /api/campaigns` filters for type, platform, content language, category, title search, and section; public details include only the signed-in creator's own submissions. Discover follows the reference marketplace structure with a scoped graphite/coral palette, category tabs, Instagram/TikTok/YouTube platform icon filters beside search, image-led Featured and New rails, an All grid, ETB rates, remaining-budget bars, and urgency states. Campaigns now store eligible platforms using the existing `SocialPlatform` enum; older campaigns with an empty platform list remain eligible for all platforms. Admin create/edit includes platform targeting. Migrations `20261129003835_add_campaign_cover_image` and `20261129005649_add_campaign_platform_targeting` are applied. Four development preview campaigns (MUSIC, CLIPPING, UGC, LOGO) are seeded with Unsplash covers; associated ledger rows are labeled simulated development funding and were created only for this preview dataset. The seed command is development-guarded and idempotent. Recognized transient database connection errors render retryable pages or return `503`; other Prisma errors remain visible. TypeScript, lint, production build, database seed/idempotence, and public API privacy/platform filter checks pass.
- Prisma runtime incident: `/api/campaigns?type=LOGO` on port 3000 returned `500` because the long-running Next.js dev process retained a Prisma model bundle from before `Campaign.platforms` was generated. The current generated client and database query were valid. Restarted the stale dev process; the same endpoint now returns `200` and includes `platforms`. Production build also passes.
- Feature 11 clip submission and baseline views: added an authenticated creator-only POST route with Telebirr, ban, campaign lifecycle/budget/platform, active OAuth ownership, post-age, duplicate, and Ethiopia-day `maxSubsPerDay` checks. Provider clients now require provider-supplied owner/publish data; TikTok verifies the token's `open_id`. Submissions persist provider view counts as `baselineViews`, `PENDING_REVIEW`, and `0` santim payout. Added the campaign-detail submission modal/readiness checklist and private status-grouped My Clips view; pending, approved, and rejected clips show `0 ETB`, rejected clips show their reason and link to Appeals, and settled clips show final views/earnings. Migration `20261129100000_unique_campaign_platform_post` is applied and Prisma status is up to date. TypeScript, lint, production build, unauthenticated API guard (`401`), campaign APIs, and mobile heading layout checks pass; lint retains the existing profile-settings warning. Appeals page/form implementation remains in Feature 12.

## In Progress

- None.

## Next Up

1. `12-admin-moderation-and-appeals.md`

After Features 09 and 16: `17-brand-workspace-and-campaign-management.md`.

## Open Questions

- Confirm TikTok Display API vs. Creator Insights approval timeline for Ethiopia audience geography (fallback: enforce country-share filter on Instagram & YouTube first while TikTok returns views).
- Confirm local legal/tax receipt format required by initial pilot brands.

## Architecture Decisions

- **Brand:** KlipET, Sage & Deep Pine palette (`#EDF1D6`, `#9DC08B`, `#609966`, `#40513B`), Light + Dark toggle.
- **Auth:** Custom HTTP-only JWT (`jose`) supporting Email+Password and Telegram Login Widget; Admin requires TOTP 2FA.
- **Verification:** Strict OAuth API-only (TikTok, Instagram Reels, YouTube Shorts).
- **Campaigns:** Full 4-type parity (`CLIPPING`, `MUSIC`, `LOGO`, `UGC`) + optional hybrid pricing (`flatFee` + `CPM`).
- **Brand access:** Email-registered brand accounts own a workspace and campaign drafts; admins review rights and verify bank transfers before publishing. Online checkout and team invitations are out of v1 scope.
- **Settlement & Payouts:** Campaign-end API settlement; 10% fee on spent budget only; on-demand Telebirr withdrawals with 200 ETB minimum (`20000` santim).
- **Stack:** Next.js 16 monolith + Prisma + Managed PostgreSQL + `pg-boss` worker (no Redis).
- **Interface language:** English only across the web app, Telegram bot, and notifications. Campaign language preferences remain targeting metadata and are not an interface locale.

## Session Notes

- English-only migration is complete and verified with lint, TypeScript, production build, and mobile/desktop browser checks.
- Feature 02's creator/admin shell baseline is implemented; brand navigation/layout and working logout remain planned. Discovery and campaign routes are intended to be public; creator submission and private creator pages require authentication.
- Feature 03 now models Brand workspaces and campaign reviews. The migration backfills existing campaign names into Brand rows. `prisma migrate dev` could not run because `.env` has no `DATABASE_URL`; database application is still pending. Prisma Client generation, schema validation, lint, TypeScript, and production build all passed.
- Brand self-service login/workspaces are in v1 product scope but are not yet available in code. Feature 03 and Feature 04 must implement the foundation before Feature 17's workspace flow; admin review and public-report extensions are specified in Features 09 and 16.
- Feature 04 implemented JWT/password/Telegram/TOTP auth, brand owner registration, protected routes, auth pages, and working creator logout. Prisma migration `20261128090224_auth_email_verification` was created and applied; a later status check could not reach the configured Prisma PostgreSQL host.
- Feature 05 uses the existing profile fields in `User`; configure `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` to enable deep links. Profile content is rendered behind Suspense for Next.js 16 Cache Components.
- Feature 06 implemented the OAuth foundation for TikTok, Instagram Professional, and YouTube, including AES-256-GCM token encryption and provider-specific stats/refresh clients. Live callback verification and provider credential setup remain pending.
- Feature 07 pg-boss worker setup was completed with typed queue helpers, explicit queue creation, the standalone worker process, cron scheduling, test enqueueing, and verified live PostgreSQL job pickup and graceful shutdown.
- Feature 09 migration was applied to the configured PostgreSQL database; the schema status is up to date. Campaign publishing can be retried if Telegram queueing is temporarily unavailable.
- Feature 10 public campaign APIs return only live campaign fields; creator submissions are queried only for a verified creator session. Runtime checks confirmed the list returns `200` with four seeded campaigns, detail returns public cover data without exposing `mySubmissions` to visitors, and invalid filters return `400`.
- Feature 10 now distinguishes temporary DNS/network failures such as `EAI_AGAIN` from an empty campaign result. The Discover UI preserves the current filters and offers retry; public campaign APIs respond with `503` and `Retry-After` for transient DB connectivity failures.
- The Feature 10 development seed is repeatable: a second run created zero records and confirmed all four campaign/deposit pairs already existed.
- Feature 10 platform filter API checks return 4 campaigns for All, 3 for TikTok, 3 for Instagram, and 2 for YouTube based on seeded campaign targeting.
- Feature 11 submission limits count submissions from the current Ethiopia calendar day (`Africa/Addis_Ababa`). Live provider ownership/date behavior still depends on valid platform OAuth credentials and provider API access; the local unauthenticated route guard was verified without a live OAuth submission.
