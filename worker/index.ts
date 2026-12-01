import "dotenv/config";
import { PgBoss, type Job } from "pg-boss";
import type {
  TelegramCampaignBroadcastPayload,
  CampaignSettlementSweepPayload,
  SettleCampaignPayload,
  OAuthTokenRefreshPayload,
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
      for (const job of jobs) {
        console.log("[pg-boss] OAuth token refresh stub", {
          jobId: job.id,
          socialAccountId: job.data.socialAccountId,
        });
      }
    },
  );

  await boss.schedule(
    "campaign-settlement-sweep",
    "*/15 * * * *",
    { triggeredAt: new Date().toISOString() } satisfies CampaignSettlementSweepPayload,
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
