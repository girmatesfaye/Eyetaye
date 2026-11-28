Read `context/architecture-context.md` and `context/code-standards.md` before starting.

Implement custom lightweight HTTP-only JWT authentication supporting creator and brand Email + Password accounts, creator Telegram Login Widget, route protection, and Admin TOTP 2FA.

## Implementation

1. **Crypto & Session (`lib/auth/`):**
   - `session.ts`: Sign and verify JWTs using `jose` (`HS256`) stored in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie (`klipet_session`). Include `userId`, `role`, and `twoFactorVerified` in claims.
   - `password.ts`: Hash and verify passwords using `bcryptjs` or `argon2`.
   - `telegram-login.ts`: Verify Telegram Login Widget data hash via HMAC-SHA256 using `SHA256(TELEGRAM_BOT_TOKEN)` and reject payloads older than 5 minutes.
   - `totp.ts`: Generate and verify 6-digit TOTP codes for Admin 2FA (`otpauth`).
2. **API Routes (`app/api/auth/`):**
   - `POST /api/auth/register` — Creator email + password registration, creates verification token, sends verification email (console/SMTP adapter), sets session.
   - `POST /api/auth/register/brand` — Brand email + password registration; atomically creates the `BRAND` user, a `Brand` workspace, and its initial `OWNER` membership. Never accept role or ownership from an untrusted request body.
   - `POST /api/auth/login` — Rate-limited email + password login.
   - `POST /api/auth/telegram` — Creator-only Telegram login; verifies Telegram Login Widget payload, finds or creates a `CREATOR` user with `telegramChatId`, sets session.
   - `POST /api/auth/logout` — Clears session cookie.
   - `POST /api/auth/admin-2fa` — Verifies Admin TOTP code and upgrades session claim `twoFactorVerified = true`.
3. **Route Protection (`proxy.ts`):**
   - Public paths: `/`, `/discover`, `/campaigns/**` (read-only campaign discovery/detail), `/sign-in`, `/sign-up`, `/sign-up/brand`, `/report/**`, `/api/campaigns` (read-only GET), `/api/auth/**`, and `/api/telegram/webhook`.
   - Redirect unauthenticated requests to private creator routes (`/clips`, `/wallet`, `/profile`) and brand workspace routes (`/brand/**`) to `/sign-in`; a public campaign page must not expose private creator submissions.
   - Route authenticated users to the correct workspace by role: creators to `/discover`, brand users to `/brand`, and admins to `/admin` after TOTP verification.
   - Enforce creator, brand, and admin role boundaries on their respective mutations; every brand campaign handler also checks BrandMembership ownership.
   - Enforce `role === 'ADMIN'` and `twoFactorVerified === true` on `/admin/**` and `/api/admin/**`.
4. **Auth UI (`/sign-in`, `/sign-up`):**
   - Creator sign-up includes Email + Password and "Continue with Telegram"; brand sign-up is a separate email + password flow that creates a workspace. Sign-in is shared and routes users to the correct workspace by role. All interface copy is English.

## Check When Done

- Users can sign up/log in via Email + Password or Telegram Login.
- Session cookie is `HttpOnly` and verified on server routes.
- `/admin` blocks non-admins and requires 2FA verification.
- Brand registration creates an owned workspace and cannot grant admin or creator privileges.
- Brand endpoints enforce workspace membership on every campaign read and mutation.
- Visitors can browse `/discover` and public campaign details without signing in; submitting a clip requires an authenticated creator.
- `npm run build` passes.
