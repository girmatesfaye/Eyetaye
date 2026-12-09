Read `context/project-overview.md` and `context/ui-context.md` before starting.

Build the optional read-only, shareable Brand Campaign Report page. Authenticated brand owners also see full campaign reporting inside their workspace (Feature 17); the public link remains safe to share without an account.

## Implementation

1. **Public Report API (`GET /api/reports/[publicReportToken]`):**
   - Looks up campaign by `publicReportToken` (returns `404` if invalid; never exposes creator private emails, Telebirr phones, or internal admin notes).
   - Returns:
     - Campaign metadata (brand name, title, type, status, dates, CPM/flat fee).
     - Aggregated metrics: total approved clips, active creators, total verified views, budget spent vs. total budget.
     - Transparent fee breakdown: Creator Payouts, configured Platform Fee (`0%`, `5%`, or `10%` of settled creator payouts), and Unspent Budget Refund (once `CLOSED`).
     - Top performing approved clips (platform, creator public handle, post URL, verified views).
2. **Public Report UI (`/report/[publicReportToken]`):**
   - Clean, executive-ready single-column layout in KlipET's Sage & Pine theme (English-only with Light/Dark toggle).
   - KPI summary cards, budget utilization bar, transparent fee split panel, and clickable grid of top clips.
   - Optimized for mobile preview when forwarded in Telegram or WhatsApp.

## Check When Done

- `/report/[publicReportToken]` is publicly accessible without login (`proxy.ts` allows it).
- No sensitive creator PII (email, Telebirr number, Telegram ID) is leaked in the payload or HTML.
- Fee split and unspent refund numbers match `ledger_entries` exactly.
- `npm run build` passes.
