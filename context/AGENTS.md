<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

## Application Building Context

Read the following files in order before implementing or making any architectural decision:

1. `context/project-overview.md` — product definition, goals, roles, and scope for KlipET (ክሊፕ ኢት)
2. `context/architecture-context.md` — system structure, boundaries, ledger invariants, OAuth rules, and background jobs
3. `context/ui-context.md` — light/dark theme tokens, Sage/Pine palette, typography (Latin + Ge'ez), mobile-first navigation, and component conventions
4. `context/code-standards.md` — TypeScript, Next.js, Prisma, and security standards
5. `context/ai-workflow-rules.md` — spec-driven development workflow, scoping rules, and delivery approach
6. `context/progress-tracker.md` — current phase, completed work, open questions, and next steps

Update `context/progress-tracker.md` after each meaningful implementation change.

If implementation changes the architecture, scope, or standards documented in the context files, update the relevant file before continuing.
