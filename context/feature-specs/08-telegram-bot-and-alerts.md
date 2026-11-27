Read `context/architecture-context.md` and `context/project-overview.md` before starting.

Build the Telegram Bot webhook, account linking flow, creator commands, and throttled `pg-boss` campaign broadcast worker.

## Implementation

1. **Telegram API Client (`lib/telegram/client.ts`):**
   - Lightweight `fetch` wrapper for `sendMessage` with inline keyboard support and error detection for `403 Forbidden` (user blocked bot) and `429 Too Many Requests` (respect `retry_after`).
2. **Webhook (`app/api/telegram/webhook/route.ts`):**
   - Verify `X-Telegram-Bot-Api-Secret-Token` header against `TELEGRAM_WEBHOOK_SECRET`.
   - Handle commands:
     - `/start <token>`: Verifies deep-link token, binds `telegramChatId` to the `User`, replies with welcome + language buttons.
     - `/campaigns`: Lists up to 5 `LIVE` campaigns with ETB rate and "View Campaign" URL button.
     - `/earnings`: Queries `ledger_entries` and replies with Available Balance and Total Paid in ETB.
     - `/language`: Toggles `en` / `am` on `User`.
     - `/stop`: Sets `alertsEnabled = false` and confirms opt-out.
3. **Broadcast Worker (`worker/jobs/telegram-broadcast.ts`):**
   - Triggered when a campaign transitions to `LIVE`.
   - Finds opted-in creators matching the campaign's language/categories, inserts `TelegramDelivery` rows (`QUEUED`), and sends messages throttled to **<= 25 messages/sec**.
   - Updates `TelegramDelivery` to `SENT`, `FAILED`, or `BLOCKED` (and disables alerts on `BLOCKED`).
4. **Notification Helpers (`lib/telegram/notify.ts`):**
   - Direct single-message helpers for Clip Approved, Clip Rejected (with written reason), Campaign Settled, and Telebirr Payout Sent (with `providerRef`).

## Check When Done

- Webhook rejects requests without a valid secret token (`401`).
- `/start <token>` links an email-registered creator's Telegram account.
- `/campaigns`, `/earnings`, `/language`, and `/stop` work in both English and Amharic.
- Broadcast job respects the 25 msg/s rate limit and prevents duplicate sends.
- `npm run build` passes.
