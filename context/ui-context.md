# UI Context

## Brand Identity

- **Name:** KlipET
- **Tagline:** Clip. Post. Earn Verified ETB.
- **Interface language:** English only. Campaign content-language preferences do not change UI language.

## Theme & Color Palette

Supports both **Light** and **Dark** modes via `next-themes` (`class` attribute on `<html>`, default `system` with user toggle). Built on the earthy Sage & Deep Pine fintech palette (`#EDF1D6`, `#9DC08B`, `#609966`, `#40513B`).

All colors are defined as CSS custom properties in `app/globals.css` and mapped to Tailwind tokens via `@theme inline`. Components must use semantic tokens — no hardcoded hex values or raw Tailwind color classes like `slate-*` or `green-*`.

### Light Mode Tokens (`:root`)

| Role                  | CSS Variable             | Hex / Value                 |
| --------------------- | ------------------------ | --------------------------- |
| Page background       | `--bg-base`              | `#EDF1D6` (Warm Sage Cream) |
| Card / Surface        | `--bg-surface`           | `#F8FAF0` (Soft Off-White)  |
| Elevated surface      | `--bg-elevated`          | `#FFFFFF`                   |
| Subtle surface / pill | `--bg-subtle`            | `#E1E8C5`                   |
| Default border        | `--border-default`       | `#C8D6B9`                   |
| Subtle border         | `--border-subtle`        | `#D9E2CC`                   |
| Primary text          | `--text-primary`         | `#40513B` (Deep Pine)       |
| Secondary text        | `--text-secondary`       | `#53664E`                   |
| Muted text            | `--text-muted`           | `#6F826A`                   |
| Brand primary         | `--accent-primary`       | `#609966` (Forest Sage)     |
| Brand hover           | `--accent-primary-hover` | `#4E8254`                   |
| Brand soft / tint     | `--accent-soft`          | `#9DC08B` (Soft Sage)       |
| Brand dim background  | `--accent-primary-dim`   | `rgba(96, 153, 102, 0.14)`  |
| On-brand text         | `--text-on-brand`        | `#FFFFFF`                   |
| Success               | `--state-success`        | `#2E7D32`                   |
| Warning               | `--state-warning`        | `#B45309`                   |
| Error                 | `--state-error`          | `#C62828`                   |

### Dark Mode Tokens (`.dark`)

| Role                  | CSS Variable             | Hex / Value                 |
| --------------------- | ------------------------ | --------------------------- |
| Page background       | `--bg-base`              | `#121711` (Deep Pine Black) |
| Card / Surface        | `--bg-surface`           | `#1A2218`                   |
| Elevated surface      | `--bg-elevated`          | `#232D20`                   |
| Subtle surface / pill | `--bg-subtle`            | `#2C3828`                   |
| Default border        | `--border-default`       | `#40513B` (Deep Pine)       |
| Subtle border         | `--border-subtle`        | `#2F3D2B`                   |
| Primary text          | `--text-primary`         | `#EDF1D6` (Warm Sage Cream) |
| Secondary text        | `--text-secondary`       | `#C5D1B8`                   |
| Muted text            | `--text-muted`           | `#8FA186`                   |
| Brand primary         | `--accent-primary`       | `#9DC08B` (Soft Sage)       |
| Brand hover           | `--accent-primary-hover` | `#B1CF9F`                   |
| Brand soft / tint     | `--accent-soft`          | `#609966` (Forest Sage)     |
| Brand dim background  | `--accent-primary-dim`   | `rgba(157, 192, 139, 0.16)` |
| On-brand text         | `--text-on-brand`        | `#121711`                   |
| Success               | `--state-success`        | `#6EE7B7`                   |
| Warning               | `--state-warning`        | `#FBBF24`                   |
| Error                 | `--state-error`          | `#F87171`                   |

## Typography

| Role                      | Font              | CSS Variable  |
| ------------------------- | ----------------- | ------------- |
| Primary UI                | Plus Jakarta Sans | `--font-sans` |
| Numbers / ETB / Ref Codes | JetBrains Mono    | `--font-mono` |

- Load Plus Jakarta Sans and JetBrains Mono via `next/font/google` and attach their CSS variables to `<html>`.
- Format currency consistently with English numerals and the `ETB` suffix (for example, `200 ETB`) using `tabular-nums` (`font-mono`).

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
