Read `context/project-overview.md` and `context/architecture-context.md` before starting.

Build the Admin Moderation Queue, Creator Appeals workflow, and fraud ban controls.

## Implementation

1. **Admin Moderation APIs (`app/api/admin/submissions/`):**
   - `GET /api/admin/submissions?status=PENDING_REVIEW` — Returns moderation queue with post URL, creator handle, campaign brief summary, and baseline views.
   - `POST /api/admin/submissions/[id]/approve` — Transitions `PENDING_REVIEW` -> `APPROVED`, sets `approvedAt`, and sends a Telegram confirmation to the creator.
   - `POST /api/admin/submissions/[id]/reject` — Requires a non-empty English `rejectionReason`. Transitions to `REJECTED` and sends the written reason to the creator via Telegram.
2. **Appeals APIs:**
   - `POST /api/submissions/[id]/appeal` (Creator) — Allowed once per `REJECTED` submission; creates `Appeal` (`OPEN`).
   - `POST /api/admin/appeals/[id]/resolve` (Admin) — Marks `UPHELD` (keeps rejected) or `OVERRULED` (moves submission to `APPROVED`), saves `adminNote`, notifies creator on Telegram.
3. **Fraud Ban API:**
   - `POST /api/admin/users/[id]/ban` — Sets `isBanned = true`, rejects any `PENDING_REVIEW` submissions, and blocks future logins/submissions.
4. **Admin UI (`/admin/moderation` & `/admin/appeals`):**
   - Split review cards with external post preview link, preset rejection reason chips (Wrong Audio, Missing Logo, Low Quality, Off-Brief) + custom note input, and one-click Approve/Reject.

## Check When Done

- Rejecting without a written reason returns `400`.
- Creators receive immediate Telegram notifications on Approve, Reject, and Appeal decisions.
- Banned users cannot submit new clips or request withdrawals.
- `npm run build` passes.
