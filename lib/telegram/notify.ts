import { prisma } from "@/lib/prisma";
import { getTelegramAppUrl, sendTelegramMessage } from "@/lib/telegram/client";
import { sendTelegramCampaignCard, type TelegramCampaignCardData } from "@/lib/telegram/campaign-card";
import { escapeTelegramHtml } from "@/lib/telegram/escape-html";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { formatSantimAsDecimalEtb } from "@/lib/ledger/reconciliation";

async function notify(chatId: string | null | undefined, text: string): Promise<boolean> {
  if (!chatId) return false;
  const result = await sendTelegramMessage(chatId, text);
  return result.ok;
}

export function notifyClipApproved(chatId: string | null | undefined, campaignTitle: string): Promise<boolean> {
  return notify(chatId, `Your clip for "<b>${escapeTelegramHtml(campaignTitle)}</b>" was approved.`);
}

export function notifyClipRejected(
  chatId: string | null | undefined,
  campaignTitle: string,
  reason: string,
): Promise<boolean> {
  return notify(
    chatId,
    `Your clip for "<b>${escapeTelegramHtml(campaignTitle)}</b>" was rejected.\nReason: ${escapeTelegramHtml(reason)}`,
  );
}

export function notifyCampaignSettled(chatId: string | null | undefined, campaignTitle: string): Promise<boolean> {
  const walletUrl = `${getTelegramAppUrl()}/wallet`;
  return notify(
    chatId,
    `Campaign "<b>${escapeTelegramHtml(campaignTitle)}</b>" has settled. View your earnings in your eyeta wallet: ${escapeTelegramHtml(walletUrl)}`,
  );
}

export function notifyUnfundedCampaignSettled(
  chatId: string | null | undefined,
  campaignTitle: string,
  finalViews: number,
): Promise<boolean> {
  return notify(
    chatId,
    `Thank you for participating in "<b>${escapeTelegramHtml(campaignTitle)}</b>"! Your clip(s) finished with ${finalViews.toLocaleString("en-ET")} final views.`,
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
  const noteText = adminNote ? `\nAdmin note: ${escapeTelegramHtml(adminNote)}` : "";
  return notify(chatId, `Appeal result for "<b>${escapeTelegramHtml(campaignTitle)}</b>":\n${outcomeText}${noteText}`);
}

export function notifyMinViewsReached(
  chatId: string | null | undefined,
  campaignTitle: string,
  minViews: number,
  fundingMode: "PREPAID" | "UNFUNDED" = "PREPAID",
): Promise<boolean> {
  const safeTitle = escapeTelegramHtml(campaignTitle);
  if (fundingMode === "UNFUNDED") {
    return notify(
      chatId,
      `Milestone reached! Your clip for "<b>${safeTitle}</b>" passed ${minViews.toLocaleString("en-ET")} verified views. Thank you for creating with the community!`,
    );
  }
  return notify(
    chatId,
    `Milestone reached! Your clip for "<b>${safeTitle}</b>" passed ${minViews.toLocaleString("en-ET")} verified views and is now eligible for payout at settlement.`,
  );
}

export async function notifyLowCampaignBudget(
  chatId: string | null | undefined,
  campaign: TelegramCampaignCardData,
): Promise<boolean> {
  if (!chatId) return false;
  const result = await sendTelegramCampaignCard(chatId, campaign, "low-budget");
  return result.ok;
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

async function notifyBrandContacts(params: {
  brandId: string;
  subject: string;
  message: string;
  html: string;
}): Promise<void> {
  const contacts = await prisma.brandMembership.findMany({
    where: {
      brandId: params.brandId,
      role: { in: ["OWNER", "MEMBER"] },
    },
    select: {
      user: {
        select: {
          email: true,
          telegramChatId: true,
          alertsEnabled: true,
        },
      },
    },
  });

  await Promise.allSettled(
    contacts.flatMap(({ user }) => [
      ...(user.alertsEnabled && user.telegramChatId
        ? [sendTelegramMessage(user.telegramChatId, params.message)]
        : []),
      ...(user.email
        ? [sendTransactionalEmail({
          to: user.email,
          subject: params.subject,
          text: params.message.replace(/<[^>]*>/g, ""),
          html: params.html,
        })]
        : []),
    ]),
  );
}

export async function notifyBrandLeftoverAvailable(params: {
  brandId: string;
  campaignId: string;
  campaignTitle: string;
  amountSantim: number;
  fundingMethod: string;
  autoCredited?: boolean;
}): Promise<void> {
  const title = escapeTelegramHtml(params.campaignTitle);
  const amount = formatSantimAsDecimalEtb(params.amountSantim);
  const action = params.autoCredited
    ? "was automatically added to your Brand Credit wallet"
    : "is available to add to your Brand Credit wallet";
  const message = `<b>Campaign funds available</b>\n${title}: ${amount} ETB ${action}.`;
  const path = `/brand/campaigns/${encodeURIComponent(params.campaignId)}`;
  const escapedUrl = escapeTelegramHtml(`${getTelegramAppUrl()}${path}`);
  const html = `<p>${title}: ${amount} ETB ${action}.</p><p><a href="${escapedUrl}">View campaign</a></p>`;
  await notifyBrandContacts({
    brandId: params.brandId,
    subject: "eyeta campaign balance update",
    message: `${message}\n${escapedUrl}`,
    html,
  });
}

export function notifyAdminCampaignLeftover(params: {
  campaignTitle: string;
  amountSantim: number;
  fundingMethod: string;
  autoCredited?: boolean;
}): Promise<void> {
  const action = params.autoCredited ? "auto-credited to Brand Credit" : "awaiting brand decision";
  return notifyAdmins(
    `<b>Campaign leftover</b>\n${escapeTelegramHtml(params.campaignTitle)}: ${formatSantimAsDecimalEtb(params.amountSantim)} ETB (${escapeTelegramHtml(params.fundingMethod)}), ${action}.`,
  );
}
