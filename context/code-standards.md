# Code Standards

## General

- Keep modules small and single-purpose.
- Fix root causes — do not layer workarounds.
- Do not mix unrelated concerns in one component or route handler.
- Respect the system boundaries defined in `context/architecture-context.md`.

## TypeScript

- Strict mode is mandatory (`strict: true`).
- Never use `any`; define explicit `interface` contracts or Zod-inferred types.
- Validate all external inputs (API bodies, query params, webhook payloads, OAuth callbacks) with Zod before trusting them.

## Next.js

- Default to React Server Components (RSC).
- Add `"use client"` only for interactive forms, theme controls, modals, and client-side state.
- Keep route handlers thin — delegate database transactions, ledger math, and external API calls to `lib/` services.
- Never run bulk broadcasts or multi-post settlement loops inside HTTP route handlers; enqueue them into `pg-boss`.

## Money & Ledger Discipline

- Represent all money as integer `santim` (`number` or `BigInt` where appropriate, `Int` in Prisma).
- Use a shared formatter (`formatEtb(santim)`) for display — never perform division by `100` ad hoc in components.
- Every ledger mutation must execute inside `prisma.$transaction(...)`.
- Never write `UPDATE` or `DELETE` queries against `ledger_entries`.

## Security

- Always verify session cookies via the shared server-side helpers in `lib/auth/` before accessing protected resources. Keep session signing and verification in `lib/auth/session.ts` as specified by Feature 04.
- Enforce role checks (`CREATOR`, `BRAND`, or `ADMIN`) and resource ownership on every mutation. Brand campaign reads and writes must also verify active membership in the campaign's owning brand; never accept a client-supplied `brandId` as authorization.
- Rate-limit login, registration, and withdrawal request endpoints.
- Encrypt all OAuth tokens before persisting and decrypt only inside server-side API clients.
- Never log secrets, JWTs, OAuth tokens, or raw passwords.

## Styling & Copy

- Use semantic CSS custom property utilities (`bg-base`, `bg-surface`, `text-copy-primary`, `text-brand`, `border-surface-border`).
- Never hardcode hex values or raw Tailwind color scales inside components.
- English is the only supported interface and Telegram notification language. Keep user-facing copy clear and consistent; do not add locale state, language cookies, translation dictionaries, or language toggles.
- Campaign content-language preferences are targeting metadata, not interface locale.

## File Organization

- `lib/prisma.ts` — cached Prisma singleton.
- `lib/auth/` — JWT session, password hashing, Telegram HMAC verifier, TOTP 2FA.
- `lib/ledger/` — balance calculation, settlement math, withdrawal locking.
- `lib/social/` — TikTok, Instagram, and YouTube OAuth + stats clients.
- `lib/telegram/` — Bot API client, webhook handler, English message templates.
- `worker/` — `pg-boss` job handlers and scheduler.
- `components/` — UI composition only (`components/ui/*` untouched shadcn primitives).
