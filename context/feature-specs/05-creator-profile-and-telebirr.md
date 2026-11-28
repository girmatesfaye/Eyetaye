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

## Accepted Preferences

- Categories: Music, Comedy, Sports, Business, Gaming, Education, Lifestyle, Food, Technology, Fashion, Travel, Other.
- Campaign content languages: Amharic, Afaan Oromo, Tigrinya, Somali, Afar, Sidama, Wolaytta, English.
- Campaign setup should reuse these category and language values so creator preferences can match campaign targeting.

## Current Implementation Status

- `GET /api/me` and `PATCH /api/me` are implemented with creator-role checks, masked social-token placeholders, preference validation, and Ethiopian Telebirr phone normalization. The existing `User` fields cover this feature; no schema migration is required.
- The profile page supports Telebirr setup, campaign alert categories, content-language preferences, alert opt-in, Telegram status, and linked social-account status.
- Email/password creators without Telegram see a session-dismissible shell banner. Telegram link tokens are compact HMAC-signed payloads of at most 64 characters and expire after 15 minutes; the verifier is ready for the Feature 08 `/start` webhook.
- `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` must be configured for Telegram deep links; the token endpoint returns a clear service-unavailable error when it is missing or invalid.
- Verified with `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
