# Progress Tracker

Update this file whenever the current phase, active feature, or implementation state changes.

## Current Phase

- Phase 0: Project Setup & Foundation

## Current Goal

- Complete `feature-specs/03-prisma-schema-and-ledger.md`.

## Completed

- Product architecture, end-to-end 3-role flows, English-only branding, and spec roadmap finalized.
- `feature-specs/01-design-system.md`: Tailwind Sage/Pine light/dark tokens, English typography, theme provider, shadcn/ui primitives, Lucide, and ETB formatter.
- `feature-specs/02-i18n-and-app-shell.md`: responsive creator and admin shells with English navigation and placeholder routes; locale switching and persistence are not part of the product.
- English-only migration: removed runtime locale dictionaries, provider, cookie handling, and language controls; revised project and downstream feature documentation. Preserved campaign content-language targeting separately from interface language.

## In Progress

- None yet.

## Next Up

1. `03-prisma-schema-and-ledger.md`
2. `04-auth-email-and-telegram.md`
3. `05-creator-profile-and-telebirr.md`

## Open Questions

- Confirm TikTok Display API vs. Creator Insights approval timeline for Ethiopia audience geography (fallback: enforce country-share filter on Instagram & YouTube first while TikTok returns views).
- Confirm local legal/tax receipt format required by initial pilot brands.

## Architecture Decisions

- **Brand:** KlipET, Sage & Deep Pine palette (`#EDF1D6`, `#9DC08B`, `#609966`, `#40513B`), Light + Dark toggle.
- **Auth:** Custom HTTP-only JWT (`jose`) supporting Email+Password and Telegram Login Widget; Admin requires TOTP 2FA.
- **Verification:** Strict OAuth API-only (TikTok, Instagram Reels, YouTube Shorts).
- **Campaigns:** Full 4-type parity (`CLIPPING`, `MUSIC`, `LOGO`, `UGC`) + optional hybrid pricing (`flatFee` + `CPM`).
- **Settlement & Payouts:** Campaign-end API settlement; 10% fee on spent budget only; on-demand Telebirr withdrawals with 200 ETB minimum (`20000` santim).
- **Stack:** Next.js 16 monolith + Prisma + Managed PostgreSQL + `pg-boss` worker (no Redis).
- **Interface language:** English only across the web app, Telegram bot, and notifications. Campaign language preferences remain targeting metadata and are not an interface locale.

## Session Notes

- English-only migration is complete and verified with lint, TypeScript, production build, and mobile/desktop browser checks.
- Feature 02 is complete as the responsive English-only app shell; feature 03 (`03-prisma-schema-and-ledger.md`) is next.
