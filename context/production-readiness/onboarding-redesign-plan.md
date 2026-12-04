# Onboarding & Auth Redesign Plan

## Goal
Replace the fragmented `/sign-in`, `/sign-up`, and `/sign-up/brand` flow with a unified, guided onboarding experience:

1. **Unified Auth Entry** (`/sign-in`) — Email + code/password or Google OAuth.
2. **Role Selection** (`/onboarding`) — "I'm a Business" vs. "I'm a Creator".
3. **Role-Specific Setup**:
   - **Creator**: `/onboarding/username` → `/discover`
   - **Brand**: `/onboarding/name` → `/onboarding/company` → `/brand`

---

## 1. Non-Destructive Scope
- **Untouched**: `/discover`, `/brand`, `/admin`, campaign creation/management, payouts, and social/YouTube OAuth.
- **Backward Compatibility**: Existing users who already have a `username` (Creator) or `Brand` profile are treated as onboarded and bypass `/onboarding`.

---

## 2. Database / Schema (Minimal)
- Add `onboardingCompletedAt DateTime?` to `User` (optional; can also be inferred from `username` / `Brand` relation).
- Ensure `Brand` (or `Company`) model supports:
  - `isAgency` (`Boolean`)
  - `companyName` (`String`)
  - `website` (`String`)
  - `logoUrl` (`String?`)
  - `industry` (`String`)
  - `referralSource` (`String?`)
- Ensure `User` supports:
  - `name` (`String?`)
  - `username` (`String? @unique`) — lowercase alphanumeric only.

---

## 3. Auth Entry & Routing Changes
- **`/sign-in` (`app/(auth)/sign-in/page.tsx`)**:
  - Keep **Continue with Google** and Email auth.
  - Remove confusing split sign-up links; new users are routed to `/onboarding` automatically after authenticating.
- **`/sign-up` & `/sign-up/brand`**:
  - Redirect to `/sign-in` (or `/onboarding` if already authenticated) so old links still work.
- **Google OAuth Callback (`app/api/auth/google/callback/route.ts`)**:
  - For new users (or users with `onboardingCompletedAt == null`), redirect to `/onboarding` instead of `/discover`.
- **Email Auth / Verification**:
  - Same rule: if `onboardingCompletedAt == null`, redirect to `/onboarding`; otherwise redirect to `/brand` or `/discover`.

---

## 4. New Onboarding Pages
1. **`/onboarding`** — Role selection:
   - Card 1: **I'm a Business** (brands, labels, artists, agencies) → sets role to `BRAND`, navigates to `/onboarding/name`.
   - Card 2: **I'm a Creator** (clippers, editors, creators) → sets role to `CREATOR`, navigates to `/onboarding/username`.
2. **`/onboarding/username`** (Creator):
   - Input for `username` with live validation (`^[a-z0-9]+$`) and availability check.
   - Preview: `klipet.com/@username`.
   - On submit: saves `username`, sets `onboardingCompletedAt`, redirects to `/discover`.
3. **`/onboarding/name`** (Brand):
   - Input for user's full name.
   - On submit: saves `name`, navigates to `/onboarding/company`.
4. **`/onboarding/company`** (Brand):
   - Brand vs. Agency toggle.
   - Company name, website, logo upload, industry selector.
   - Optional "How did you hear about us?" selector.
   - Terms of Service & Privacy Policy agreement checkbox.
   - On submit: creates/updates `Brand` record, sets `onboardingCompletedAt`, redirects to `/brand`.

---

## 5. Implementation Order
1. Verify/update Prisma schema (`User` and `Brand` fields) and run migration.
2. Add onboarding API endpoints (`POST /api/onboarding/role`, `POST /api/onboarding/username`, `POST /api/onboarding/company`).
3. Build `/onboarding`, `/onboarding/username`, `/onboarding/name`, `/onboarding/company` pages.
4. Update Google callback and email auth redirects to route incomplete users to `/onboarding`.
5. Simplify `/sign-in` and redirect `/sign-up` routes.

