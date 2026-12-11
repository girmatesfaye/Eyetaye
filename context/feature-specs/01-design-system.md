Read `context/AGENTS.md` and `context/ui-context.md` before starting.

Set up the KlipET design system, English typography, Light/Dark theme tokens, and `shadcn/ui` primitives.

## Implementation

1. Install and configure `shadcn/ui`, `lucide-react`, and `next-themes`.
2. Add these shadcn components (do not edit `components/ui/*` after generation):
   - `button`
   - `card`
   - `dialog`
   - `drawer` / `sheet`
   - `input`
   - `textarea`
   - `tabs`
   - `badge`
   - `select`
   - `scroll-area`
   - `skeleton`
   - `sonner` (toast notifications)
3. Configure `app/globals.css` with both `:root` (Light) and `.dark` (Dark) CSS custom properties matching the exact blue, navy, and amber palette from `context/ui-context.md` (`#8ECAE6`, `#219EBC`, `#023047`, `#FFB703`, `#FB8500`) and map them via `@theme inline`.
4. Load `DM Sans` and `Noto Sans Ethiopic` in `app/layout.tsx` using `next/font/google` and attach their CSS variables to `<html>`.
5. Wrap the root layout in a `ThemeProvider` (`next-themes`, `attribute="class"`, `defaultTheme="system"`, `enableSystem`).
6. Create `lib/utils.ts` with `cn()` and `formatEtb(santim: number)`; currency output always uses English numerals and the `ETB` suffix.

## Check When Done

- Light and Dark modes switch cleanly with zero hardcoded hex colors in components.
- `formatEtb(20000)` returns `"200 ETB"`.
- `npm run build` passes.
