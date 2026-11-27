Read `context/project-overview.md` and `context/ui-context.md` before starting.

Build the creator profile settings page, Telebirr payout number setup, campaign content-language preferences, and the Telegram alert connection banner for email-registered creators. All interface copy and validation errors are English.

## Implementation

1. **API Routes:**
   - `GET /api/me` — Returns current creator profile, linked social accounts (masked tokens), Telegram connection status, and Telebirr phone.
   - `PATCH /api/me` — Validates and updates `telebirrPhone` (Ethiopian format: `+2519...`, `09...`, `+2517...`, `07...`, normalized to `+251...`), `languages` (campaign content-language preferences), `categories`, and `alertsEnabled`.
   - `POST /api/me/telegram-link-token` — Generates a short-lived signed deep-link token (15 min expiry) returning `https://t.me/<BOT_USERNAME>?start=<token>`.
2. **UI (`/profile` & Global Banner):**
   - If the logged-in creator registered via email and `telegramChatId === null`, show a dismissible-per-session banner at the top of the Creator Shell: **"Connect Telegram to get instant campaign alerts & review updates"** with a one-tap deep-link button.
   - Profile form for Telebirr phone number, alert categories (Music, Comedy, Sports, Business, Gaming, etc.), campaign content-language preferences, and Telegram connection status.

## Check When Done

- Creators can save and normalize Ethiopian Telebirr phone numbers.
- Email-registered users see the Connect Telegram banner until `telegramChatId` is linked.
- `PATCH /api/me` rejects invalid phone numbers with clear English errors.
- `npm run build` passes.
