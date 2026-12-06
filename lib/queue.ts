// Typed pg-boss queue singleton and job payload contracts for background worker execution.
import { PgBoss } from "pg-boss";

export type JobName =
  | "telegram-campaign-broadcast"
  | "campaign-settlement-sweep"
  | "settle-campaign"
  | "oauth-token-refresh"
  | "sync-live-submission-views"
  | "brand-refund-fallback-sweep";

export interface TelegramCampaignBroadcastPayload {
  campaignId: string;
  scheduledAt?: string;
}

export interface CampaignSettlementSweepPayload {
  triggeredAt: string;
}

export interface SettleCampaignPayload {
  campaignId: string;
}

export interface OAuthTokenRefreshPayload {
  socialAccountId: string;
}

export interface BrandRefundFallbackSweepPayload {
  triggeredAt: string;
}

export type JobPayload =
  | TelegramCampaignBroadcastPayload
  | CampaignSettlementSweepPayload
  | SettleCampaignPayload
  | OAuthTokenRefreshPayload
  | BrandRefundFallbackSweepPayload;

const globalQueue = globalThis as typeof globalThis & {
  __klipetPgBoss?: PgBoss;
};

export async function getQueue(): Promise<PgBoss> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to use the background job queue.");
  }

  if (!globalQueue.__klipetPgBoss) {
    const boss = new PgBoss({
      connectionString: process.env.DATABASE_URL,
    });
    await boss.start();
    for (const queueName of [
      "telegram-campaign-broadcast",
      "campaign-settlement-sweep",
      "settle-campaign",
      "oauth-token-refresh",
      "sync-live-submission-views",
      "brand-refund-fallback-sweep",
    ] as const) {
      await boss.createQueue(queueName);
    }
    globalQueue.__klipetPgBoss = boss;
  }

  return globalQueue.__klipetPgBoss;
}
