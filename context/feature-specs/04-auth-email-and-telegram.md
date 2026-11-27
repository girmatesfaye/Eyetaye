Read `context/architecture-context.md` and `context/code-standards.md` before starting.

Implement custom lightweight HTTP-only JWT authentication supporting Email + Password, Telegram Login Widget, route protection, and Admin TOTP 2FA.

## Implementation

1. **Crypto & Session (`lib/auth/`):**
   - `session.ts`: Sign and verify JWTs using `jose` (`HS256`) stored in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie (`klipet_session`). Include `userId`, `role`, and `twoFactorVerified` in claims.
   - `password.ts`: Hash and verify passwords using `bcryptjs` or `argon2`.
   - `telegram-login.ts`: Verify Telegram Login Widget data hash via HMAC-SHA256 using `SHA256(TELEGRAM_BOT_TOKEN)` and reject payloads older than 5 minutes.
   - `totp.ts`: Generate and verify 6-digit TOTP codes for Admin 2FA (`otpauth`).
2. **API Routes (`app/api/auth/`):**
   - `POST /api/auth/register` — Email + password registration, creates verification token, sends verification email (console/SMTP adapter), sets session.
   - `POST /api/auth/login` — Rate-limited email + password login.
   - `POST /api/auth/telegram` — Verifies Telegram Login Widget payload, finds or creates `User` with `telegramChatId`, sets session.
   - `POST /api/auth/logout` — Clears session cookie.
   - `POST /api/auth/admin-2fa` — Verifies Admin TOTP code and upgrades session claim `twoFactorVerified = true`.
3. **Route Protection (`proxy.ts`):**
   - Public paths: `/`, `/sign-in`, `/sign-up`, `/report/**`, `/api/auth/**`, `/api/telegram/webhook`.
   - Redirect unauthenticated requests on creator routes to `/sign-in`.
   - Enforce `role === 'ADMIN'` and `twoFactorVerified === true` on `/admin/**` and `/api/admin/**`.
4. **Auth UI (`/sign-in`, `/sign-up`):**
   - Clean, mobile-first single card with Email + Password form AND "Continue with Telegram" button. All interface copy is English.

## Check When Done

- Users can sign up/log in via Email + Password or Telegram Login.
- Session cookie is `HttpOnly` and verified on server routes.
- `/admin` blocks non-admins and requires 2FA verification.
- `npm run build` passes.
