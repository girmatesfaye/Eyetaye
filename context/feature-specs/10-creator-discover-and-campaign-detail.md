Read `context/ui-context.md` and `context/project-overview.md` before starting.

Build the public/creator Discover feed and the Campaign Detail page with Clipster-parity cards adapted for Ethiopian creators.

Campaign discovery and campaign details are publicly browsable without an account. Creator authentication is required for submitting clips and viewing private creator-specific submission information. Never expose a creator's private submission state in a public response.

## Implementation

1. **API Routes:**
   - `GET /api/campaigns` — Returns `LIVE` campaigns with filters: `type` (`ALL`, `CLIPPING`, `MUSIC`, `LOGO`, `UGC`), `platform` (`ALL`, `TIKTOK`, `INSTAGRAM`, `YOUTUBE`), `language`, `category`, title search, and sections (`featured`, `new`, `all`). Computes `remainingBudgetSantim = budgetSantim - spentSantim`.
   - Campaigns may target one or more social platforms. An empty platform list means unrestricted and remains eligible under each platform filter for backward compatibility.
   - `GET /api/campaigns/[id]` — Returns full campaign details, rules, asset pack URL, and (if authenticated) the creator's own submissions for this campaign.
2. **Discover UI (`/discover`):**
   - Filter bar: `All`, `Clipping`, `Music`, `Logo`, `UGC` + Instagram, TikTok, and YouTube platform controls beside campaign search, with language/category filters.
   - Sections: **Featured**, **New**, and **All Campaigns**.
   - Mobile-first Campaign Card: category badge, relative time posted, title, rate display (e.g., `150 ETB / 1K views` or `50 ETB + 150 ETB / 1K views`), remaining budget progress bar, Ethiopia audience requirement badge, and end date.
3. **Campaign Detail UI (`/campaigns/[id]`):**
   - English campaign brief, downloadable asset pack link, Do's & Don'ts, exact payout rules (`Min Views`, `Cap per Post`, `Cap per Creator`, `Min ET Audience %`, `Max Submissions/Day`), and a prominent **"Submit Clip"** CTA.

### Simple & Addictive Card Details

- Show a concrete earnings example directly on each campaign card (e.g., `10K views = 1,500 ETB`) computed from `cpmSantim` + `flatFeeSantim` so creators understand the payout in 3 seconds without doing CPM math.
- Display a high-contrast remaining budget progress bar and live countdown/urgency badge when `< 25%` of budget remains.

## Check When Done

- Discover feed filters accurately by all 4 campaign types and language.
- Platform filters accurately return campaigns that target the selected platform; unrestricted legacy campaigns remain visible in every platform result.
- Visitors can browse Discover and public campaign details; unauthenticated users are prompted to sign in as creators before submitting.
- Hybrid pricing (`flatFee + CPM`) renders clearly in English.
- Campaign language filters target content languages only and do not alter the interface language.
- Campaign detail page loads fast on mobile with lightweight markup and zero heavy embedded video.
- `npm run build` passes.
