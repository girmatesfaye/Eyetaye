import { prisma } from "../../lib/prisma";
import { type TelegramSendResult } from "../../lib/telegram/client";
import { sendTelegramCampaignCard } from "../../lib/telegram/campaign-card";

export async function runTelegramCampaignBroadcast(campaignId: string): Promise<void> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { brand: { select: { name: true } } },
  });
  if (!campaign || campaign.status !== "LIVE") return;

  // Broadcast to all eligible creators with Telegram + alerts enabled for maximum campaign discovery.
  const creators = await prisma.user.findMany({
    where: {
      role: "CREATOR",
      isBanned: false,
      alertsEnabled: true,
      campaignAlertsEnabled: true,
      telegramChatId: { not: null },
    },
    select: { id: true },
  });

  if (creators.length === 0) return;

  await prisma.telegramDelivery.createMany({
    data: creators.map((creator) => ({
      campaignId: campaign.id,
      userId: creator.id,
      status: "QUEUED" as const,
    })),
    skipDuplicates: true,
  });

  const deliveries = await prisma.telegramDelivery.findMany({
    where: {
      campaignId: campaign.id,
      status: "QUEUED",
      user: {
        telegramChatId: { not: null },
        alertsEnabled: true,
        campaignAlertsEnabled: true,
      },
    },
    include: { user: { select: { telegramChatId: true } } },
  });

  for (const [index, delivery] of deliveries.entries()) {
    const chatId = delivery.user.telegramChatId;
    if (!chatId) continue;

    let result: TelegramSendResult;
    try {
      result = await sendTelegramCampaignCard(chatId, campaign, "new");

      if (!result.ok && result.retryAfterSeconds) {
        const retryAfterSeconds = result.retryAfterSeconds;
        await new Promise((resolve) => setTimeout(resolve, retryAfterSeconds * 1000));
        result = await sendTelegramCampaignCard(chatId, campaign, "new");
      }
    } catch (error) {
      result = {
        ok: false,
        blocked: false,
        error: error instanceof Error ? error.message : "Unknown Telegram error",
      };
    }

    if (result.ok) {
      await prisma.telegramDelivery.update({
        where: { id: delivery.id },
        data: { status: "SENT", sentAt: new Date(), error: null },
      });
    } else if (result.blocked) {
      await prisma.telegramDelivery.update({
        where: { id: delivery.id },
        data: { status: "BLOCKED", error: result.error ?? "Bot blocked" },
      });
      await prisma.user.update({
        where: { id: delivery.userId },
        data: { alertsEnabled: false },
      });
    } else {
      await prisma.telegramDelivery.update({
        where: { id: delivery.id },
        data: { status: "FAILED", error: result.error ?? "Telegram send failed" },
      });
    }

    if (index < deliveries.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  }
}
