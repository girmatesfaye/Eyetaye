# Progress Tracker

Update this file whenever the current phase, active feature, or implementation state changes.

## Current Phase

- Phase 0: Project Setup & Foundation

## Current Goal

- Complete `feature-specs/01-design-system.md` (Tailwind Sage/Pine light+dark tokens, fonts, shadcn/ui, Lucide).

## Completed

- Product architecture, end-to-end 3-role flows, branding (`KlipET / ክሊፕ ኢት`), and spec roadmap finalized.

## In Progress

- None yet.

## Next Up

1. `01-design-system.md`
2. `02-i18n-and-app-shell.md`
3. `03-prisma-schema-and-ledger.md`
4. `04-auth-email-and-telegram.md`

## Open Questions

- Confirm TikTok Display API vs. Creator Insights approval timeline for Ethiopia audience geography (fallback: enforce country-share filter on Instagram & YouTube first while TikTok returns views).
- Confirm local legal/tax receipt format required by initial pilot brands.

## Architecture Decisions

- **Brand:** KlipET (ክሊፕ ኢት), Sage & Deep Pine palette (`#EDF1D6`, `#9DC08B`, `#609966`, `#40513B`), Light + Dark toggle.
- **Auth:** Custom HTTP-only JWT (`jose`) supporting Email+Password and Telegram Login Widget; Admin requires TOTP 2FA.
- **Verification:** Strict OAuth API-only (TikTok, Instagram Reels, YouTube Shorts).
- **Campaigns:** Full 4-type parity (`CLIPPING`, `MUSIC`, `LOGO`, `UGC`) + optional hybrid pricing (`flatFee` + `CPM`).
- **Settlement & Payouts:** Campaign-end API settlement; 10% fee on spent budget only; on-demand Telebirr withdrawals with 200 ETB minimum (`20000` santim).
- **Stack:** Next.js 16 monolith + Prisma + Managed PostgreSQL + `pg-boss` worker (no Redis).

## Session Notes

- Ready to begin Step 1 (`01-design-system.md`).
