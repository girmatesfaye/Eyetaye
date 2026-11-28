# KlipET

Clip. Post. Earn Verified ETB.

KlipET is an Ethiopia-first creator clipping marketplace. Brands fund campaigns in Ethiopian Birr, creators publish short-form clips to their own social accounts, and earnings are based on platform-verified views and audience share.

The web app and Telegram bot use English-only interface and notification copy. Campaign content-language preferences are separate targeting metadata and do not change the interface language.

## Requirements

- Node.js compatible with the installed Next.js 16 version
- npm

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Admin Seed

For initial admin provisioning, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your local `.env`. Use a password with at least 12 characters. `ADMIN_TOTP_SECRET` is optional; when omitted for a new admin, the seed command generates a TOTP secret and prints its authenticator provisioning URI once.

```bash
npm run seed:admin
```

Add the provisioning URI to an authenticator app before signing in. The seed command refuses to promote an existing creator or brand account. Running it for an existing admin updates the password and keeps an already-enabled TOTP secret unless `ADMIN_TOTP_SECRET` is explicitly set.

If the setup URI was missed, run `npm run admin:totp-setup`. It writes the existing URI to the git-ignored `.admin-totp-setup.txt` file with owner-only permissions. In your authenticator app, add an account using the setup key from the URI, then delete the file after enrollment.

For local development without an authenticator app, run `npm run admin:totp-code` and promptly enter the displayed six-digit code at `/admin/2fa`. This helper is disabled when `NODE_ENV=production` and prints only the current short-lived code, never the TOTP secret.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Project Structure

- `app/` — Next.js App Router pages and layouts
- `components/` — Application shells and UI components
- `context/` — Product, architecture, coding standards, and feature specifications
- `lib/` — Shared utilities and domain helpers

See [context/progress-tracker.md](context/progress-tracker.md) for the current implementation phase and next feature.
