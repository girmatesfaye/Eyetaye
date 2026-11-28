# Progress Tracker

Update this file whenever the current phase, active feature, or implementation state changes.

## Current Phase

- Phase 0: Project Setup & Foundation

## Current Goal

- Finish Feature 04 auth hardening and end-to-end verification for Email, Telegram, Brand registration, route protection, and Admin TOTP.

## Completed

- Product architecture, target Creator/Brand/Admin flows, English-only branding, and spec roadmap documented.
- `feature-specs/01-design-system.md`: Tailwind Sage/Pine light/dark tokens, English typography, theme provider, shadcn/ui primitives, Lucide, and ETB formatter.
- Feature 01 implementation verified in code: theme tokens/provider, typography, UI primitives, and ETB formatter are present; production build passed in the prior implementation session.
- Feature 02 baseline implementation: English-only creator/admin shells and placeholder routes are present. This is not the final role-aware shell: the creator logout control is disabled and the brand shell is not implemented.
- English-only migration: removed runtime locale dictionaries, provider, cookie handling, and language controls; revised project and downstream feature documentation. Preserved campaign content-language targeting separately from interface language.
- Feature 03 brand schema implementation: added `BRAND`, brand memberships, campaign ownership, campaign review lifecycle, regenerated Prisma Client, and added a data-preserving follow-up migration. Prisma validation, lint, TypeScript, and production build pass.
- Feature 04 auth foundation: HTTP-only JWT sessions, bcrypt passwords, Telegram HMAC verification, Zod input validation, login registration and logout routes, brand owner transactions, Admin TOTP verification, role route protection, and English auth pages implemented.

## In Progress

- End-to-end auth verification against PostgreSQL and production credentials. The auth migration was created and database application is ready, but the configured `db.prisma.io` server was unreachable during the status check.

## Next Up

1. `05-creator-profile-and-telebirr.md`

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
