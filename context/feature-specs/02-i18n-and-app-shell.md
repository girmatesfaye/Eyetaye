Read `context/ui-context.md` and `context/code-standards.md` before starting.

Build the responsive mobile-first navigation shell. KlipET's web interface is English-only; do not add locale dictionaries, locale cookies, or language controls.

## Implementation

1. Set the document language to English and use English UI copy directly.
2. Build the **Creator App Shell** (`components/layout/creator-shell.tsx`):
   - **Mobile (`< md`):**
   - Sticky compact Top Header: KlipET logo, Light/Dark toggle, and Hamburger Drawer (Appeals, Support, Logout).
   - Fixed Bottom Tab Bar with 4 items: `Discover` (`/discover`), `My Clips` (`/clips`), `Wallet` (`/wallet`), `Profile` (`/profile`).
   - **Desktop (`>= md`):**
   - Fixed Left Sidebar (`240px`) with brand mark, primary nav links, theme toggle, and user summary.
3. Build the **Admin Shell** (`components/layout/admin-shell.tsx`) with desktop sidebar links: Overview, Campaigns, Moderation Queue, Withdrawals, Appeals, Reconciliation.
4. Build a role-specific **Brand Shell** for `/brand/**` with workspace overview, Campaigns, and account navigation. Match creator-shell mobile/desktop responsiveness while keeping brand navigation separate from creator and admin navigation.
5. Add placeholder pages for `/discover`, `/clips`, `/wallet`, `/profile`, `/admin`, and `/brand` to verify routing and layout.
6. Connect the logout control to the auth logout action when Feature 04 is implemented; do not leave a disabled logout button in the completed authenticated shell.

## Check When Done

- Navigation labels and placeholder content render in English.
- No locale cookie, locale provider, or language toggle is present.
- Mobile view displays both the Bottom Tab Bar and the Top Header + Drawer cleanly.
- Desktop view displays the Left Sidebar and hides the Bottom Tab Bar.
- Brand users see only the Brand Shell and brand navigation; creator and admin navigation is not mixed into it.
- Logout clears the authenticated session after Feature 04 is available.
- `npm run build` passes.

## Current Implementation Status

- Creator, admin, and brand shells are implemented with English-only navigation, responsive mobile/desktop layouts, and working `SignOutButton` logout controls.
- All v1 creator (`/discover`, `/clips`, `/wallet`, `/profile`, `/appeals`, `/support`), admin (`/admin`, `/admin/campaigns`, `/admin/moderation`, `/admin/appeals`, `/admin/withdrawals`, `/admin/reconciliation`), and brand (`/brand`, `/brand/campaigns`, `/brand/account`) routes are implemented.
