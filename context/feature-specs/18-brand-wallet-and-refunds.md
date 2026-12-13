# Feature Spec 18: Brand Wallet, Leftover Budget & Refund Workflow

## Overview
When a campaign ends (`CLOSED`) with unspent budget (`brandRefundSantim > 0`), Klipet currently calculates `brandRefundSantim = Math.max(0, budgetSantim - totalSpentSantim)` in `lib/ledger/settlement.ts` and records `BRAND_REFUND` in the ledger, but there is no user-facing or admin-facing workflow to return those funds or reuse them.

This spec defines the **Brand Wallet / Credit** system, **Refund vs. Re-campaign** decision flow, **JamiDev 7% fee handling**, **Admin notification & manual payout queue**, and **14-day auto-credit fallback**.

---

## Core Design Decisions

1. **Brand Wallet / Credit Model**
   - Unspent campaign funds belong to the brand as **Klipet Brand Credit** (or can be cashed out via a formal Refund Request).
   - Brands can use their available Brand Credit to fund new campaigns or extend existing ones without a new deposit or admin deposit verification.

2. **JamiDev 7% Fee Policy**
   - **Re-campaign / Brand Credit (0% extra loss):** Keeping leftover funds in Brand Credit or rolling them into a new campaign retains **100% of the unspent value**.
   - **Cash Refund (Pass-through Fee):** If the campaign was funded via JamiDev and the brand insists on a cash refund:
     - Clearly disclose that JamiDev’s **7% gateway processing fee is non-refundable** on cashouts (and show the exact net refund amount vs. 100% credit value).
     - **Manual Bank Transfer:** Cash refunds are processed via **admin manual bank transfer** (not Jami’s API), with a clear notice to the brand that manual bank processing takes time (e.g. 1–3 business days).

3. **Default Fallback (7–14 Days)**
   - If a brand does not respond to the leftover-budget prompt within **14 days** (configurable), the unspent balance is **automatically credited to their Brand Wallet** and a reminder notification is sent.
   - They can still request a manual bank withdrawal later from their Brand Wallet.

4. **Respect Existing `SETTING` Logic**
   - All JamiDev vs. Manual Bank logic must respect the platform’s Jami setting (`lib/payments/jami.ts` / admin settings) so if Jami is disabled, Jami-specific options are hidden/bypassed cleanly.

5. **Full Auditability (Both Dashboards)**
   - Every state transition (`UNSPENT_AVAILABLE` → `CREDITED_TO_WALLET` / `REFUND_REQUESTED` → `REFUND_PAID`) must be logged with timestamps, amounts, fee deductions, deposit method, and actor (Brand / Admin / System) and visible in **both** the Brand Dashboard and Admin Dashboard.

6. **Pending External Wallet Top-Ups**
   - Bank top-ups are separate from campaign deposits and remain unavailable until an admin verifies the unique transaction ID and amount.
   - Verified top-ups become reusable Brand Credit through an immutable wallet transaction. A linked campaign may reserve that credit only after its campaign and funding checks pass.
   - If a verified, funded campaign is canceled before launch, release its unused reserved funds to Brand Credit. The brand may request a cash refund through the audited manual refund workflow.

---

## User & Admin Flows

### 1. Campaign Ends with Leftover Funds (`brandRefundSantim > 0`)
- **Trigger:** Campaign settles (`CLOSED`) with `brandRefundSantim > 0`.
- **Brand Notification:**
  - In-app action banner on Brand Dashboard & `brand-campaign-detail.tsx`.
  - External notification (Email / Telegram if enabled).
  - Prompt: *"Your campaign ended with X ETB unspent. Keep 100% as Klipet Credit for your next campaign, or request a cash refund."*
- **Admin Notification:**
  - Informational log in Admin Dashboard showing campaign ended with unspent balance + original funding method (`JAMI` vs `BANK`).

### 2. Brand Choice A: Keep as Brand Credit / Re-campaign
- Brand clicks **"Move to Brand Credit"** (or **"Re-campaign with Balance"**).
- `brandRefundSantim` is credited to the Brand’s Wallet (`BRAND_CREDIT` ledger entry).
- **100% of unspent amount** is available immediately to fund a new campaign draft (skipping `SUBMITTED → APPROVED` payment wait).

### 3. Brand Choice B: Request Cash Refund
- Brand clicks **"Request Cash Refund"**.
- **If funded via JamiDev:**
  - UI displays breakdown:
    - Unspent amount: `X ETB`
    - Non-refundable JamiDev gateway fee (7%): `-Y ETB`
    - Net bank refund: `Z ETB`
    - Notice: *"Refunds are sent via manual bank transfer and may take 1–3 business days. Keep as Klipet Credit to retain 100%."*
- **If funded via Manual Bank Deposit:**
  - UI displays full unspent amount (`X ETB`) and manual bank transfer processing time notice.
- Brand confirms/enters bank payout details (Bank Name, Account Number, Account Holder Name).
- Creates a `RefundRequest` (`status: PENDING`) and **immediately notifies Admin** (Admin Dashboard badge/queue + Telegram/Email alert).

### 4. Admin Refund Queue & Settlement
- **Admin Dashboard → Pending Refunds:**
  - Lists all `PENDING` refund requests with:
    - Brand name & Campaign
    - Original deposit method (`JAMI` or `BANK`)
    - Gross unspent, 7% fee deduction (if Jami), and Net payout amount
    - Brand’s bank account details
- Admin sends the bank transfer manually and clicks **"Mark Refund Paid"** (with optional bank reference/receipt note).
- System records the final payout in the ledger, updates status to `PAID`, and notifies the Brand.

### 5. 14-Day Auto-Credit Fallback (Scheduled Job)
- Background job checks `CLOSED` campaigns with `brandRefundSantim > 0` that have no `RefundRequest` and no `CREDITED_TO_WALLET` action after 14 days.
- Automatically credits `brandRefundSantim` to the Brand Wallet and sends a reminder notification.

---

## Data & Ledger Considerations (For Implementation Phase)
- **Ledger:** Keep `BRAND_REFUND` / `BRAND_CREDIT` / `BRAND_WITHDRAWAL` entries immutable and auditable in `ledger_entries` so `lib/ledger/reconciliation.ts` remains balanced.
- **Data Model:** Add `BrandWallet` (or derive from ledger) and `BrandRefundRequest` (`campaignId`, `brandId`, `fundingMethod`, `grossSantim`, `feeSantim`, `netSantim`, `bankDetails`, `status`, `adminNote`, `processedBy`, `processedAt`).
- **Audit Log:** Record every action in both Brand transaction history and Admin reconciliation/audit logs.

