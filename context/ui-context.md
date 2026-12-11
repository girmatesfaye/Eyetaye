# UI Context

## Brand Identity

- **Name:** KlipET
- **Tagline:** Clip. Post. Earn Verified ETB.
- **Interface language:** English only. Campaign content-language preferences do not change UI language.

## Theme & Color Palette

Supports both **Light** and **Dark** modes via `next-themes` (`class` attribute on `<html>`, default `system` with user toggle). The brand palette uses sky blue `#8ECAE6`, teal `#219EBC`, deep navy `#023047`, amber `#FFB703`, and orange `#FB8500`. Light mode keeps white page surfaces; dark mode keeps a black page background.

All colors are defined as CSS custom properties in `app/globals.css` and mapped to Tailwind tokens via `@theme inline`. Components use semantic tokens wherever possible.

### Light Mode Tokens (`:root`)

| Role | CSS Variable | Hex / Value |
| --- | --- | --- |
| Page background | `--bg-base` | `#FFFFFF` |
| Card / surface | `--bg-surface` | `#FFFFFF` |
| Elevated surface | `--bg-elevated` | `#FFFFFF` |
| Subtle surface / pill | `--bg-subtle` | `#F1F7FA` |
| Default border | `--border-default` | `#D1E7EF` |
| Subtle border | `--border-subtle` | `#DDECF2` |
| Primary text | `--text-primary` | `#023047` |
| Secondary text | `--text-secondary` | `#28576B` |
| Muted text | `--text-muted` | `#517486` |
| Brand primary | `--accent-primary` | `#219EBC` |
| Brand hover | `--accent-primary-hover` | `#197F99` |
| Brand soft / highlight | `--accent-soft` | `#8ECAE6` |
| Warm accent | `--state-warning` | `#FB8500` |
| On-brand text | `--text-on-brand` | `#000000` |

### Dark Mode Tokens (`.dark`)

| Role | CSS Variable | Hex / Value |
| --- | --- | --- |
| Page background | `--bg-base` | `#000000` |
| Card / surface | `--bg-surface` | `#071923` |
| Elevated surface | `--bg-elevated` | `#0B2634` |
| Subtle surface / pill | `--bg-subtle` | `#023047` |
| Default border | `--border-default` | `#17465A` |
| Primary text | `--text-primary` | `#F1F8FC` |
| Secondary text | `--text-secondary` | `#B8D8E5` |
| Muted text | `--text-muted` | `#8ECAE6` |
| Brand primary | `--accent-primary` | `#8ECAE6` |
| Brand hover | `--accent-primary-hover` | `#B4DFF0` |
| Brand soft / highlight | `--accent-soft` | `#FFB703` |
| Warm accent | `--state-warning` | `#FFB703` |
| On-brand text | `--text-on-brand` | `#000000` |

## Typography

| Role | Font | CSS Variable |
| --- | --- | --- |
| All Latin UI text, headings, numbers, and brand display | DM Sans | `--font-sans`, `--font-heading`, `--font-mono` |
| Ethiopic glyph fallback | Noto Sans Ethiopic | `--font-ethiopic` |

- Load DM Sans and Noto Sans Ethiopic via `next/font/google` and attach their CSS variables to `<html>`. All UI font tokens resolve to DM Sans; Noto Sans Ethiopic supplies glyphs DM Sans does not include.
- Keep ETB values formatted with English numerals and the `ETB` suffix (for example, `200 ETB`) using `tabular-nums`.

## Border Radius

| Context                        | Class         |
| ------------------------------ | ------------- |
| Badges, inputs, small buttons  | `rounded-xl`  |
| Campaign cards, stat panels    | `rounded-2xl` |
| Modals, bottom sheets, dialogs | `rounded-3xl` |

## Component Library & Icons

- **UI Kit:** `shadcn/ui` on top of Tailwind CSS. Generated components live in `components/ui/` and are never directly edited unless explicitly required.
- **Icons:** `lucide-react` (stroke-based only). Sizes: `h-4 w-4` inline, `h-5 w-5` nav/buttons, `h-8 w-8` empty states.

## Mobile-First Layout & Navigation

Designed primarily for Ethiopian creators on mid-range Android phones over 3G/4G connections (lightweight payloads, no auto-playing heavy videos).

- **Mobile (`< md`):**
  - Compact sticky **Top Header** (KlipET logo, Light/Dark toggle, Hamburger Drawer for secondary items like Appeals, Support, and Logout).
  - Fixed **Bottom Tab Bar** with 4 primary destinations: `Discover`, `My Clips`, `Wallet`, `Profile`.
- **Desktop (`>= md`):**
  - Fixed **Left Sidebar** (240px) with brand mark, primary navigation, theme control, and user card.
  - Main content container with generous whitespace (`max-w-6xl`).
- **Admin (`/admin`):**
  - Dedicated desktop-first sidebar layout for Moderation Queue, Campaigns, Withdrawal Queue, Appeals, and Ledger Exports.
- **Brand workspace (`/brand`):**
  - Authenticated workspace for campaign overview, campaign drafts and review state, funding instructions, performance, and settlement. Brand data is always scoped to the signed-in user's BrandMembership.
- **Brand Public Report (`/report/[token]`):**
  - Clean standalone single-column executive layout with zero login chrome, optimized for sharing on Telegram or WhatsApp.
