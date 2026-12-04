# KlipET Retention Analytics Plan

> **Current State:** Product analytics is **0% implemented** in the codebase. This plan defines the minimum viable event taxonomy, retention KPIs, and implementation strategy needed to measure actual user retention effectiveness.

---

## 1. Core Retention KPIs

| Role | KPI | Definition | Target Cadence |
| :--- | :--- | :--- | :--- |
| **Creator** | **Activation Rate** | % of signed-up creators who submit ≥1 clip within 7 days | Weekly |
| **Creator** | **D1 / D7 / D30 Retention** | % of creators who return to `/discover`, `/clips`, or `/wallet` on Day 1, 7, 30 | Cohort Weekly |
| **Creator** | **Clips per Active Creator** | Avg. submissions per creator per 30 days | Monthly |
| **Creator** | **Telegram Link Rate** | % of creators with `telegramChatId` connected | Weekly |
| **Brand** | **Draft-to-Live Rate** | % of created campaigns that reach `LIVE` status | Weekly |
| **Brand** | **Repeat Campaign Rate** | % of brands that launch ≥2 campaigns within 60 days | Monthly |
| **Platform** | **Notification CTR** | % of Telegram/in-app notifications that result in a session within 24h | Weekly |

---

## 2. Required Analytics Events (P0)

Implement a lightweight `trackEvent(eventName, properties)` helper (`lib/analytics/track.ts`) that sends events asynchronously (`navigator.sendBeacon` / non-blocking `fetch` on client, direct DB/sink write on server) without impacting low-bandwidth UX.

### Creator Events
1. `creator_signed_up` (`method: "google" | "telegram" | "email"`, `has_referral: boolean`)
2. `social_account_linked` (`platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE"`)
3. `telegram_linked` (`source: "banner" | "profile" | "onboarding_checklist"`)
4. `discover_viewed` (`filter_type`, `filter_platform`, `eligible_only: boolean`)
5. `campaign_viewed` (`campaign_id`, `source: "discover" | "telegram" | "post_submit"`)
6. `clip_submitted` (`campaign_id`, `platform`, `auto_selected_account: boolean`)
7. `clip_status_changed` (`submission_id`, `status: "APPROVED" | "REJECTED" | "SETTLED"`) — *server-side*
8. `min_views_milestone_reached` (`submission_id`, `campaign_id`) — *server-side*
9. `withdrawal_requested` (`amount_santim`) — *server-side*
10. `payout_card_shared` (`withdrawal_id`)

### Brand Events
11. `brand_campaign_created` (`campaign_id`, `is_rerun: boolean`)
12. `brand_campaign_submitted` (`campaign_id`)
13. `brand_campaign_funded` (`campaign_id`, `method: "jami" | "bank"`) — *server-side*
14. `public_report_viewed` (`campaign_id`)

### Notification Events
15. `notification_sent` (`channel: "telegram" | "in_app" | "email"`, `type`) — *server-side*
16. `notification_clicked` (`channel`, `type`)

---

## 3. Measurement & Validation Strategy

1. **Privacy & Financial Integrity:** Never log PII (phone numbers, emails, OAuth tokens) or raw ledger secrets in analytics properties; use `userId`, `campaignId`, and `submissionId` only.
2. **Low-Bandwidth Resilience:** Batch or use `sendBeacon`; never block navigation or form submission on analytics calls.
3. **Rollout Validation:**
   - **Week 1:** Verify all 16 events fire in staging and appear in the analytics store with correct `userId` and `role`.
   - **Week 2–4:** Establish baseline Activation Rate, Telegram Link Rate, and Brand Draft-to-Live Rate **before** shipping Phase 2 personalization, so impact can be measured via before/after cohort comparison.

