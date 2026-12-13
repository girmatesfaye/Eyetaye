# System Settings & Feature Toggle Specification

Read `context/architecture-context.md` and `context/code-standards.md` before implementing.

## 1. Purpose

This document defines a **standalone `SystemSetting` table and runtime toggle pattern** for `klipet`. It allows new or experimental features (for example, *"share a clip to earn additional income"*) to be turned **ON (`1`)** or **OFF (`0`)** at runtime without redeploying code and **without disrupting existing core behavior**.

When a setting's value is `"0"` (or not yet configured in the database), the application behaves exactly as it does today. When set to `"1"`, the gated feature appears in the UI and becomes active on the backend and worker.

---

## 2. Non-Disruptive Design Principles

1. **Standalone Table (Zero Impact on Existing Models):**
   - `SystemSetting` has no required foreign keys from `User`, `Campaign`, `Submission`, `LedgerEntry`, or `WithdrawalRequest`.
   - Existing database queries, migrations, and flows remain untouched.
2. **Safe-by-Default Fallback:**
   - Missing `syscode` row → treated as `"0"` (disabled / normal behavior).
   - Database read error or unexpected value → treated as `"0"` (never crashes existing pages).
3. **Dual Enforcement (UI + Backend/Worker):**
   - **UI:** Hides or shows the feature based on the setting.
   - **API Routes & `worker/` Jobs:** Must also check `isFeatureEnabled(syscode)` before executing the feature's logic. Never rely on UI hiding alone.
4. **Protect In-Flight Financial/Ledger Data:**
   - Flipping a feature from `"1"` to `"0"` must only stop **new** actions/offers from starting.
   - Any `Submission`, `LedgerEntry`, or `WithdrawalRequest` already created while the feature was `"1"` must continue to settle and reconcile normally.

---

## 3. Data Model (`prisma/schema.prisma`)

Add a standalone `SystemSetting` model:

| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `String` | `@id @default(cuid())` |
| `syscode` | `String` | `@unique` — stable uppercase key, e.g. `CLIP_SHARE_BONUS_ENABLED` |
| `description` | `String` | Plain-English explanation of what `"1"` and `"0"` do |
| `value` | `String` | `@default("0")` — `"1"` = enabled, `"0"` = disabled (string allows numeric/config values later) |
| `updatedById` | `String?` | Nullable `User.id` for admin audit trail (no cascade delete) |
| `createdAt` | `DateTime` | `@default(now())` |
| `updatedAt` | `DateTime` | `@updatedAt` |

### Naming Convention for `syscode`
- Use `UPPER_SNAKE_CASE` with a clear domain prefix:
  - `CLIP_SHARE_BONUS_ENABLED`
  - `CREATOR_REFERRAL_ENABLED`
  - `AUTO_SETTLEMENT_BONUS_ENABLED`

---

## 4. Application Layer (`lib/system-settings.ts`)

Create a single, typed helper module used by Next.js Server Components, API routes, and `worker/` jobs:

1. **Central `SYSCODES` Registry:**
   - Define all known `syscode` keys and their default values (`"0"`) and descriptions in one place so code never uses raw magic strings.
2. **Helper Functions:**
   - `isFeatureEnabled(syscode: Syscode): Promise<boolean>` — returns `true` only when `value === "1"`.
   - `getSettingValue(syscode: Syscode, fallback?: string): Promise<string>` — returns raw string value (useful if a setting later stores a rate or limit).
   - `getSettingsMap(syscodes: Syscode[]): Promise<Record<Syscode, string>>` — batch-fetches multiple settings in one query.
   - `invalidateSettingsCache(): void` — clears cached values immediately when an admin updates a setting.
3. **Caching (Performance):**
   - Cache reads in memory with a short TTL (e.g., `30–60s`) so repeated checks across components/routes do not hit PostgreSQL on every request.
   - Invalidate the cache on admin write (`PATCH /api/admin/settings`).

---

## 5. Seeding & Migrations

- Add an **idempotent** seed script (or extend existing seed flow) that registers new `syscode` entries using `upsert` with:
  - `create`: `{ syscode, description, value: "0" }`
  - `update`: `{ description }` (do **not** overwrite `value` on existing rows so live admin toggles are preserved across deployments).

---

## 6. Admin Control (Optional UI / API)

When ready to manage settings without touching the database directly:
- **API:** `GET /api/admin/settings` and `PATCH /api/admin/settings/[syscode]`
  - Protected by existing admin session + role check (`ADMIN`).
  - Validates `value` (e.g., `"0"` or `"1"`), records `updatedById`, and calls `invalidateSettingsCache()`.
- **UI:** `/admin/settings` page listing each `syscode`, `description`, current toggle (`1` / `0`), and `updatedAt`.

---

## 7. Playbook: Adding Any New Feature Behind a Setting

Whenever a new feature idea is proposed, follow these steps so the existing app stays untouched when the setting is `"0"`:

1. **Register the `syscode`:** Add the key, description, and default `"0"` to `SYSCODES` in `lib/system-settings.ts` and seed it into `SystemSetting`.
2. **Gate the UI:** Pass `isEnabled = await isFeatureEnabled(SYSCODES.MY_FEATURE)` from the Server Component (or settings payload) and render the new UI section/button only when `isEnabled === true`.
3. **Gate the API:** At the top of any new API route (or inside the new branch of an existing route), check `if (!(await isFeatureEnabled(...)))` and return `403 Forbidden` (or `404`) / skip the optional branch.
4. **Gate the Worker (if applicable):** In `worker/jobs/*`, check `isFeatureEnabled(...)` before applying bonus/side-effect logic.
5. **Verify Both States:**
   - With `value = "0"`: Confirm UI is hidden, API rejects/skips the new path, and all existing flows work identically to before.
   - With `value = "1"`: Confirm UI appears, API & worker execute the new feature, and ledger/data remain consistent.

---

## 8. Example: Share & Earn Additional Income

- **`syscode`:** `CLIP_SHARE_BONUS_ENABLED`
- **`description`:** `When 1, creators see the Share & Earn bonus option on clips and earn additional income for qualified shares. When 0, normal clip submission and payout behavior applies.`
- **When `value = "0"`:**
  - Share-bonus UI is hidden on creator pages.
  - Share-bonus API endpoint returns `403` (feature disabled).
  - Settlement worker runs standard `CREATOR_EARNING` calculation only.
- **When `value = "1"`:**
  - Share-bonus UI appears on eligible clips.
  - Share-bonus API accepts and tracks qualified shares.
  - Settlement / bonus logic credits the additional earning cleanly via `LedgerEntry`.

## 9. Trusted Manual Transfers & Reusable Brand Credit

- `TRUSTED_MANUAL_TRANSFER_ENABLED` defaults to `"0"`.
- When `"1"`, brands can submit unique bank transaction IDs and optional receipt proofs for reusable Brand Credit top-ups. Pending top-ups do not increase the spendable wallet balance.
- Admins verify the bank payment and can review linked campaign content in the same queue. Verified funds become Brand Credit; a campaign launches only after content approval, rights confirmation, a future end date, and full budget allocation.
- When `"0"`, new wallet top-up requests and submissions are disabled and the legacy campaign-specific transfer flow remains available.
- Turning the setting off does not block admins from completing review of top-ups already submitted.
