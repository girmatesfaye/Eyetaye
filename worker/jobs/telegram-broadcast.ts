import { prisma } from "../../lib/prisma";
import { formatEtb } from "../../lib/utils";
import { sendTelegramMessage, type TelegramSendResult } from "../../lib/telegram/client";
import { escapeTelegramHtml } from "../../lib/telegram/escape-html";

export async function runTelegramCampaignBroadcast(campaignId: string): Promise<void> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { brand: true },
  });
  if (!campaign || campaign.status !== "LIVE") return;

  const creators = await prisma.user.findMany({
    where: {
      role: "CREATOR",
      isBanned: false,
      alertsEnabled: true,
      telegramChatId: { not: null },
      languages: campaign.languages.length ? { hasSome: campaign.languages } : undefined,
      categories: campaign.categories.length ? { hasSome: campaign.categories } : undefined,
    },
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
      user: { telegramChatId: { not: null } },
    },
    include: { user: true },
  });

  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const rate = campaign.fundingMode === "UNFUNDED"
    ? campaign.perksSummary?.trim()
      ? `Community · Just for Love — ${escapeTelegramHtml(campaign.perksSummary.trim())}`
      : "Community · Just for Love (Unpaid community campaign)"
    : campaign.cpmSantim
      ? `Earn ${formatEtb(campaign.cpmSantim)} per 1,000 verified views`
      : campaign.flatFeeSantim > 0
        ? `Flat fee ${formatEtb(campaign.flatFeeSantim)} per approved post`
        : "Reward details available on the campaign page";

  for (const [index, delivery] of deliveries.entries()) {
    const chatId = delivery.user.telegramChatId;
    if (!chatId) continue;

    let result: TelegramSendResult;
    try {
      result = await sendTelegramMessage(
        chatId,
        `<b>New live campaign: ${escapeTelegramHtml(campaign.title)}</b>\n${escapeTelegramHtml(campaign.brief.slice(0, 700))}\n${rate}\nBrand: ${escapeTelegramHtml(campaign.brand.name)}`,
        [{ text: "View Campaign", url: `${appUrl}/campaigns/${encodeURIComponent(campaign.id)}` }],
      );

      if (!result.ok && result.retryAfterSeconds) {
        const retryAfterSeconds = result.retryAfterSeconds;
        await new Promise((resolve) => setTimeout(resolve, retryAfterSeconds * 1000));
        result = await sendTelegramMessage(chatId, `<b>New live campaign: ${escapeTelegramHtml(campaign.title)}</b>\n${escapeTelegramHtml(campaign.brief.slice(0, 700))}\n${rate}`, [{ text: "View Campaign", url: `${appUrl}/campaigns/${encodeURIComponent(campaign.id)}` }]);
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
