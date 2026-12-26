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
  const safeTitle = escapeTelegramHtml(campaignTitle);
  return notify(
    chatId,
    `✅ <b>Clip approved!</b>\n\nNice work — your clip for <b>${safeTitle}</b> passed review and is officially live in the campaign. Keep the views rolling!`,
  );
}

export function notifyClipRejected(
  chatId: string | null | undefined,
  campaignTitle: string,
  reason: string,
): Promise<boolean> {
  const safeTitle = escapeTelegramHtml(campaignTitle);
  const safeReason = escapeTelegramHtml(reason);
  const appUrl = escapeTelegramHtml(`${getTelegramAppUrl()}/submissions`);
  return notify(
    chatId,
    `⚠️ <b>Clip needs attention</b>\n\nYour clip for <b>${safeTitle}</b> wasn't approved this time.\n<b>Reason:</b> ${safeReason}\n\nThink this was a mistake? You can submit an appeal from your dashboard.\n<a href="${appUrl}">View Submissions →</a>`,
  );
}

export function notifyCampaignSettled(chatId: string | null | undefined, campaignTitle: string): Promise<boolean> {
  const safeTitle = escapeTelegramHtml(campaignTitle);
  const walletUrl = escapeTelegramHtml(`${getTelegramAppUrl()}/wallet`);
  return notify(
    chatId,
    `💸 <b>Payouts are in!</b>\n\n<b>${safeTitle}</b> has wrapped up and your earnings are now ready in your eyeta wallet.\n\n<a href="${walletUrl}">Open Wallet →</a>`,
  );
}

export function notifyUnfundedCampaignSettled(
  chatId: string | null | undefined,
  campaignTitle: string,
  finalViews: number,
): Promise<boolean> {
  const safeTitle = escapeTelegramHtml(campaignTitle);
  const views = finalViews.toLocaleString("en-ET");
  return notify(
    chatId,
    `🎉 <b>Campaign wrapped!</b>\n\nThanks for creating for <b>${safeTitle}</b> — your clip(s) finished strong with <b>${views} verified views</b>. See you in the next one!`,
  );
}

export function notifyAppealResolved(
  chatId: string | null | undefined,
  campaignTitle: string,
  outcome: "UPHELD" | "OVERRULED",
  adminNote?: string | null,
): Promise<boolean> {
  const safeTitle = escapeTelegramHtml(campaignTitle);
  const header =
    outcome === "OVERRULED"
      ? `🙌 <b>Appeal accepted!</b>`
      : `📋 <b>Appeal update</b>`;
  const outcomeText =
    outcome === "OVERRULED"
      ? `Good news — your appeal for <b>${safeTitle}</b> was accepted and your clip is now approved.`
      : `We reviewed your appeal for <b>${safeTitle}</b>, and the original decision stands.`;
  const noteText = adminNote ? `\n\n<b>Admin note:</b> ${escapeTelegramHtml(adminNote)}` : "";
  return notify(chatId, `${header}\n\n${outcomeText}${noteText}`);
}

export function notifyMinViewsReached(
  chatId: string | null | undefined,
  campaignTitle: string,
  minViews: number,
  fundingMode: "PREPAID" | "UNFUNDED" = "PREPAID",
): Promise<boolean> {
  const safeTitle = escapeTelegramHtml(campaignTitle);
  const formattedViews = minViews.toLocaleString("en-ET");
  if (fundingMode === "UNFUNDED") {
    return notify(
      chatId,
      `🔥 <b>Milestone unlocked!</b>\n\nYour clip for <b>${safeTitle}</b> just crossed <b>${formattedViews} verified views</b>. Awesome momentum — thanks for creating with the community!`,
    );
  }
  return notify(
    chatId,
    `🔥 <b>Milestone unlocked!</b>\n\nYour clip for <b>${safeTitle}</b> just crossed <b>${formattedViews} verified views</b> and is now eligible for payout at settlement. Keep it going!`,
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
  const reviewUrl = escapeTelegramHtml(`${getTelegramAppUrl()}/admin/submissions`);
  const header = params.autoApproved
    ? `⚡ <b>Clip auto-approved</b> (ready for spot-check)`
    : `🎬 <b>New clip waiting for review</b>`;
  return notifyAdmins(
    `${header}\n\n<b>Campaign:</b> ${title}\n<b>Creator:</b> @${handle} · ${platform}\n\n<a href="${reviewUrl}">Review Submissions →</a>`,
  );
}

export function notifyAdminNewAppeal(params: {
  campaignTitle: string;
  reason: string;
}): Promise<void> {
  const title = escapeTelegramHtml(params.campaignTitle);
  const reason = escapeTelegramHtml(params.reason.slice(0, 200));
  const appealsUrl = escapeTelegramHtml(`${getTelegramAppUrl()}/admin/appeals`);
  return notifyAdmins(
    `⚖️ <b>New creator appeal</b>\n\n<b>Campaign:</b> ${title}\n<b>Reason:</b> ${reason}\n\n<a href="${appealsUrl}">Open Appeals →</a>`,
  );
}

async function notifyBrandContacts(params: {
  brandId: string;
  subject: string;
  message: string;
  emailText: string;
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
          text: params.emailText,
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
  const path = `/brand/campaigns/${encodeURIComponent(params.campaignId)}`;
  const rawUrl = `${getTelegramAppUrl()}${path}`;
  const escapedUrl = escapeTelegramHtml(rawUrl);

  const actionLine = params.autoCredited
    ? `<b>${amount} ETB</b> from your unspent budget is already back in your Brand Credit wallet, ready for your next campaign.`
    : `<b>${amount} ETB</b> from your unspent budget is ready to move to your Brand Credit wallet.`;

  const message = `💰 <b>Unused campaign budget returned!</b>\n\n<b>${title}</b> has wrapped up.\n${actionLine}\n\n<a href="${escapedUrl}">View Campaign →</a>`;
  const emailText = params.autoCredited
    ? `${params.campaignTitle} has wrapped up. ${amount} ETB from your unspent budget is already back in your Brand Credit wallet.\n\nView campaign: ${rawUrl}`
    : `${params.campaignTitle} has wrapped up. ${amount} ETB from your unspent budget is ready to move to your Brand Credit wallet.\n\nView campaign: ${rawUrl}`;
  const html = `<p><strong>${title}</strong> has wrapped up.</p><p>${actionLine}</p><p><a href="${escapedUrl}">View campaign →</a></p>`;

  await notifyBrandContacts({
    brandId: params.brandId,
    subject: "eyeta — Unused campaign budget returned",
    message,
    emailText,
    html,
  });
}

export function notifyAdminCampaignLeftover(params: {
  campaignTitle: string;
  amountSantim: number;
  fundingMethod: string;
  autoCredited?: boolean;
}): Promise<void> {
  const title = escapeTelegramHtml(params.campaignTitle);
  const amount = formatSantimAsDecimalEtb(params.amountSantim);
  const method = escapeTelegramHtml(params.fundingMethod);
  const statusLine = params.autoCredited
    ? `Auto-credited back to Brand Credit wallet.`
    : `Pending return to Brand Credit wallet.`;
  return notifyAdmins(
    `💰 <b>Campaign settled — budget returned</b>\n\n<b>Campaign:</b> ${title}\n<b>Leftover:</b> ${amount} ETB · ${method}\n<b>Status:</b> ${statusLine}`,
  );
}
