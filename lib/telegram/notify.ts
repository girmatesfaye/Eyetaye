import { prisma } from "@/lib/prisma";
import { sendTelegramMessage } from "@/lib/telegram/client";
import { escapeTelegramHtml } from "@/lib/telegram/escape-html";

async function notify(chatId: string | null | undefined, text: string): Promise<boolean> {
  if (!chatId) return false;
  const result = await sendTelegramMessage(chatId, text);
  return result.ok;
}

export function notifyClipApproved(chatId: string | null | undefined, campaignTitle: string): Promise<boolean> {
  return notify(chatId, `Your clip for "${campaignTitle}" was approved.`);
}

export function notifyClipRejected(
  chatId: string | null | undefined,
  campaignTitle: string,
  reason: string,
): Promise<boolean> {
  return notify(chatId, `Your clip for "${campaignTitle}" was rejected.\nReason: ${reason}`);
}

export function notifyCampaignSettled(chatId: string | null | undefined, campaignTitle: string): Promise<boolean> {
  return notify(chatId, `Campaign "${campaignTitle}" has settled. View your earnings in your KlipET wallet.`);
}

export function notifyPayoutSent(
  chatId: string | null | undefined,
  amountEtb: string,
  providerRef: string,
): Promise<boolean> {
  return notify(chatId, `Your Telebirr payout of ${amountEtb} was sent.\nProvider reference: ${providerRef}`);
}

export function notifyPayoutFailed(
  chatId: string | null | undefined,
  amountEtb: string,
  failureReason: string,
): Promise<boolean> {
  return notify(
    chatId,
    `Your Telebirr payout of ${amountEtb} could not be completed and has been reversed to your KlipET wallet.\nReason: ${failureReason}`,
  );
}

export function notifyAppealResolved(
  chatId: string | null | undefined,
  campaignTitle: string,
  outcome: "UPHELD" | "OVERRULED",
  adminNote?: string | null,
): Promise<boolean> {
  const outcomeText =
    outcome === "OVERRULED"
      ? "Your appeal was accepted — your clip has been approved."
      : "Your appeal was reviewed and the rejection stands.";
  const noteText = adminNote ? `\nAdmin note: ${adminNote}` : "";
  return notify(chatId, `Appeal result for "${campaignTitle}":\n${outcomeText}${noteText}`);
}

export function notifyMinViewsReached(
  chatId: string | null | undefined,
  campaignTitle: string,
  minViews: number,
): Promise<boolean> {
  return notify(
    chatId,
    `Milestone reached! Your clip for "${campaignTitle}" passed ${minViews.toLocaleString("en-ET")} verified views and is now eligible for payout at settlement.`,
  );
}

export function notifyLowCampaignBudget(
  chatId: string | null | undefined,
  campaignTitle: string,
  campaignId: string,
): Promise<boolean> {
  return notify(
    chatId,
    `Last chance to clip: "${campaignTitle}" has less than 20% of its budget remaining. Submit before it closes: /campaigns/${campaignId}`,
  );
}

async function notifyAdmins(text: string): Promise<void> {
  try {
    const admins = await prisma.user.findMany({
      where: {
        role: "ADMIN",
        alertsEnabled: true,
        telegramChatId: { not: null },
      },
      select: { telegramChatId: true },
    });

    const chatIds = new Set<string>();
    if (process.env.ADMIN_TELEGRAM_CHAT_ID) {
      chatIds.add(process.env.ADMIN_TELEGRAM_CHAT_ID);
    }
    for (const admin of admins) {
      if (admin.telegramChatId) chatIds.add(admin.telegramChatId);
    }

    await Promise.allSettled(
      Array.from(chatIds).map((chatId) => sendTelegramMessage(chatId, text)),
    );
  } catch (error) {
    console.error("Failed to send admin Telegram notification:", error);
  }
}

export function notifyAdminNewSubmission(params: {
  campaignTitle: string;
  handle: string;
  platform: string;
  autoApproved: boolean;
}): Promise<void> {
  const title = escapeTelegramHtml(params.campaignTitle);
  const handle = escapeTelegramHtml(params.handle);
  const platform = escapeTelegramHtml(params.platform);
  const header = params.autoApproved
    ? `<b>Auto-approved clip</b> (spot-check available)`
    : `<b>New clip pending review</b>`;
  return notifyAdmins(`${header}\nCampaign: ${title}\nCreator: @${handle} (${platform})`);
}

export function notifyAdminNewAppeal(params: {
  campaignTitle: string;
  reason: string;
}): Promise<void> {
  const title = escapeTelegramHtml(params.campaignTitle);
  const reason = escapeTelegramHtml(params.reason.slice(0, 200));
  return notifyAdmins(`<b>New creator appeal</b>\nCampaign: ${title}\nReason: ${reason}`);
}
