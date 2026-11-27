# Development Workflow

## Approach

Build KlipET incrementally using a spec-driven workflow. Read `context/` first, then execute one numbered spec from `feature-specs/` at a time. Never invent product behavior, pricing rules, or payout states that are not defined in `context/`.

## Scoping Rules

- Work on one numbered feature spec at a time.
- Prefer small, verifiable increments over large speculative rewrites.
- Do not combine unrelated boundaries (e.g., UI polish + background worker settlement) in one implementation step.

## When To Split Work

Split an implementation step if it combines:

- Ledger transaction logic and frontend dashboard styling
- OAuth provider setup for multiple social networks if one requires separate debugging
- Background `pg-boss` worker logic and unrelated API routes
- Unclear product rules not yet recorded in `context/`

If a change cannot be verified end to end quickly, split it.

## Handling Missing Requirements

- Do not invent business rules (especially around fees, caps, or withdrawal limits).
- If a requirement is ambiguous, clarify it in the relevant `context/` file before coding.
- Log unresolved questions in `context/progress-tracker.md`.

## Protected Foundation Components

Do not modify generated `components/ui/*` (shadcn/ui) files unless a spec explicitly requires it. Implement KlipET-specific layouts, cards, and styles in app-level components.

## Keeping Docs In Sync

Update `context/` immediately whenever implementation changes:
- Database schema or ledger invariants
- Auth/session behavior
- Platform API scopes or constraints
- Feature scope

## Before Moving To The Next Spec

1. Every item under `## Check When Done` in the active feature spec passes.
2. No invariant in `context/architecture-context.md` was violated.
3. `npm run build` and TypeScript checks pass cleanly.
4. `context/progress-tracker.md` is updated with what was completed.
