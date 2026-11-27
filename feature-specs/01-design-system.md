Read `context/AGENTS.md` and `context/ui-context.md` before starting.

We are setting up the KlipET (ክሊፕ ኢት) design system, Light/Dark theme tokens, bilingual fonts, and `shadcn/ui` primitives.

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
3. Configure `app/globals.css` with both `:root` (Light) and `.dark` (Dark) CSS custom properties matching the exact Sage & Deep Pine palette from `context/ui-context.md` (`#EDF1D6`, `#9DC08B`, `#609966`, `#40513B`) and map them via `@theme inline`.
4. Load `Plus Jakarta Sans`, `Noto Sans Ethiopic`, and `JetBrains Mono` in `app/layout.tsx` using `next/font/google` and attach their CSS variables to `<html>`.
5. Wrap the root layout in a `ThemeProvider` (`next-themes`, `attribute="class"`, `defaultTheme="system"`, `enableSystem`).
6. Create `lib/utils.ts` with `cn()` and `formatEtb(santim: number, locale: 'en' | 'am')`.

## Check When Done

- Light and Dark modes switch cleanly with zero hardcoded hex colors in components.
- Mixed English and Amharic text renders crisply with `Plus Jakarta Sans` + `Noto Sans Ethiopic`.
- `formatEtb(20000, 'en')` returns `"200 ETB"` and `formatEtb(20000, 'am')` returns `"200 ብር"`.
- `npm run build` passes.
