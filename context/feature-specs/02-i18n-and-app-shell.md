Read `context/ui-context.md` and `context/code-standards.md` before starting.

Build the bilingual (`en` / `am`) translation layer and the responsive mobile-first navigation shell.

## Implementation

1. Create `lib/i18n/` with typed English (`en.ts`) and Amharic (`am.ts`) dictionaries covering navigation, common actions, campaign types, and status labels.
2. Store user locale in a cookie (`klipet_locale`, default `en`) with a `LocaleProvider` and a compact `EN / አማ` toggle button.
3. Build the **Creator App Shell** (`components/layout/creator-shell.tsx`):
   - **Mobile (`< md`):**
     - Sticky compact Top Header: KlipET logo, `EN / አማ` toggle, Light/Dark toggle, and Hamburger Drawer (Appeals, Support, Logout).
     - Fixed Bottom Tab Bar with 4 items: `Discover` (`/discover`), `My Clips` (`/clips`), `Wallet` (`/wallet`), `Profile` (`/profile`).
   - **Desktop (`>= md`):**
     - Fixed Left Sidebar (`240px`) with brand mark, primary nav links, language/theme toggles, and user summary.
4. Build the **Admin Shell** (`components/layout/admin-shell.tsx`) with desktop sidebar links: Overview, Campaigns, Moderation Queue, Withdrawals, Appeals, Reconciliation.
5. Add placeholder pages for `/discover`, `/clips`, `/wallet`, `/profile`, and `/admin` to verify routing and layout.

## Check When Done

- Toggling `EN / አማ` updates all navigation labels without clipping or layout overflow.
- Mobile view displays both the Bottom Tab Bar and the Top Header + Drawer cleanly.
- Desktop view displays the Left Sidebar and hides the Bottom Tab Bar.
- `npm run build` passes.
