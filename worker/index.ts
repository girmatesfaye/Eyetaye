// Standalone pg-boss background worker for Telegram broadcasts, settlement sweeps, and OAuth token refreshes.
import "dotenv/config";
import { PgBoss, type Job } from "pg-boss";
import type {
  TelegramCampaignBroadcastPayload,
  CampaignSettlementSweepPayload,
  SettleCampaignPayload,
  OAuthTokenRefreshPayload,
  BrandRefundFallbackSweepPayload,
} from "../lib/queue";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to start the worker.");
}

const boss = new PgBoss({ connectionString: databaseUrl });

async function start(): Promise<void> {
  await boss.start();

  for (const queueName of [
    "telegram-campaign-broadcast",
    "campaign-settlement-sweep",
    "settle-campaign",
    "oauth-token-refresh",
    "oauth-token-refresh-sweep",
    "sync-live-submission-views",
    "brand-refund-fallback-sweep",
  ] as const) {
    await boss.createQueue(queueName);
  }

  await boss.work<TelegramCampaignBroadcastPayload>(
    "telegram-campaign-broadcast",
    async (jobs: Job<TelegramCampaignBroadcastPayload>[]) => {
      const { runTelegramCampaignBroadcast } = await import("./jobs/telegram-broadcast");
      for (const job of jobs) {
        await runTelegramCampaignBroadcast(job.data.campaignId);
      }
    },
  );

  await boss.work<CampaignSettlementSweepPayload>(
    "campaign-settlement-sweep",
    async (jobs: Job<CampaignSettlementSweepPayload>[]) => {
      const { runCampaignSettlementSweep } = await import("./jobs/settlement");
      for (const job of jobs) {
        const enqueued = await runCampaignSettlementSweep(boss);
        if (enqueued > 0) {
          console.log("[pg-boss] Campaign settlement sweep enqueued campaigns", {
            jobId: job.id,
            enqueued,
          });
        }
      }
    },
  );

  await boss.work<SettleCampaignPayload>(
    "settle-campaign",
    async (jobs: Job<SettleCampaignPayload>[]) => {
      const { runSettleCampaign } = await import("./jobs/settlement");
      for (const job of jobs) {
        await runSettleCampaign(job.data.campaignId);
      }
    },
  );

  await boss.work<OAuthTokenRefreshPayload>(
    "oauth-token-refresh",
    async (jobs: Job<OAuthTokenRefreshPayload>[]) => {
      const { runOAuthTokenRefresh } = await import("./jobs/oauth-refresh");
      for (const job of jobs) {
        await runOAuthTokenRefresh(job.data.socialAccountId);
      }
    },
  );

  await boss.work<CampaignSettlementSweepPayload>(
    "oauth-token-refresh-sweep",
    async (jobs: Job<CampaignSettlementSweepPayload>[]) => {
      const { runOAuthTokenRefreshSweep } = await import("./jobs/oauth-refresh");
      for (const job of jobs) {
        const enqueued = await runOAuthTokenRefreshSweep(boss);
        if (enqueued > 0) {
          console.log("[pg-boss] OAuth token refresh sweep enqueued accounts", {
            jobId: job.id,
            enqueued,
          });
        }
      }
    },
  );

  await boss.work<CampaignSettlementSweepPayload>(
    "sync-live-submission-views",
    async () => {
      const { runLiveSubmissionViewsSync } = await import("./jobs/live-views");
      await runLiveSubmissionViewsSync();
    },
  );

  await boss.work<BrandRefundFallbackSweepPayload>(
    "brand-refund-fallback-sweep",
    async (jobs: Job<BrandRefundFallbackSweepPayload>[]) => {
      const { runAutoCreditFallbackSweep } = await import("../lib/brand/refunds");
      const {
        notifyAdminCampaignLeftover,
        notifyBrandLeftoverAvailable,
      } = await import("../lib/telegram/notify");
      for (const job of jobs) {
        const credited = await runAutoCreditFallbackSweep();
        for (const campaign of credited) {
          await Promise.allSettled([
            notifyBrandLeftoverAvailable({
              brandId: campaign.brandId,
              campaignId: campaign.id,
              campaignTitle: campaign.title,
              amountSantim: campaign.amountSantim,
              fundingMethod: campaign.fundingMethod,
              autoCredited: true,
            }),
            notifyAdminCampaignLeftover({
              campaignTitle: campaign.title,
              amountSantim: campaign.amountSantim,
              fundingMethod: campaign.fundingMethod,
              autoCredited: true,
            }),
          ]);
        }
        console.log("[pg-boss] Brand refund fallback sweep completed", {
          jobId: job.id,
          autoCredited: credited.length,
        });
      }
    },
  );

  await boss.schedule(
    "campaign-settlement-sweep",
    "*/15 * * * *",
    { triggeredAt: new Date().toISOString() } satisfies CampaignSettlementSweepPayload,
  );

  await boss.schedule(
    "oauth-token-refresh-sweep",
    "0 */6 * * *",
    { triggeredAt: new Date().toISOString() } satisfies CampaignSettlementSweepPayload,
  );

  await boss.schedule(
    "sync-live-submission-views",
    "0 */3 * * *",
    { triggeredAt: new Date().toISOString() } satisfies CampaignSettlementSweepPayload,
  );

  await boss.schedule(
    "brand-refund-fallback-sweep",
    "0 * * * *",
    { triggeredAt: new Date().toISOString() } satisfies BrandRefundFallbackSweepPayload,
  );

  console.log("[pg-boss] Worker started.");
}

let shuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[pg-boss] Received ${signal}; shutting down.`);
  await boss.stop({ graceful: true });
  console.log("[pg-boss] Worker stopped cleanly.");
}

process.once("SIGINT", () => {
  void shutdown("SIGINT").then(() => process.exit(0));
});

process.once("SIGTERM", () => {
  void shutdown("SIGTERM").then(() => process.exit(0));
});

boss.on("error", (error: Error) => {
  console.error("[pg-boss] Worker error", error.message);
});

void start().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown worker startup error";
  console.error("[pg-boss] Worker failed to start", message);
  process.exitCode = 1;
});
