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
4. Add placeholder pages for `/discover`, `/clips`, `/wallet`, `/profile`, and `/admin` to verify routing and layout.

## Check When Done

- Navigation labels and placeholder content render in English.
- No locale cookie, locale provider, or language toggle is present.
- Mobile view displays both the Bottom Tab Bar and the Top Header + Drawer cleanly.
- Desktop view displays the Left Sidebar and hides the Bottom Tab Bar.
- `npm run build` passes.
