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
