import { prisma } from "@/lib/prisma";
import { sendTelegramMessage } from "@/lib/telegram/client";
import { escapeTelegramHtml } from "@/lib/telegram/escape-html";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { formatSantimAsDecimalEtb } from "@/lib/ledger/reconciliation";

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
  return notify(chatId, `Campaign "${campaignTitle}" has settled. View your earnings in your EYETAYE wallet.`);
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
    `Your Telebirr payout of ${amountEtb} could not be completed and has been reversed to your EYETAYE wallet.\nReason: ${failureReason}`,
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
    ? "was automatically added to your Brand Credit wallet after 14 days"
    : "is available to keep as Brand Credit or request as a bank refund";
  const message = `<b>Campaign funds available</b>\n${title}: ${amount} ETB ${action}.`;
  const path = `/brand/campaigns/${encodeURIComponent(params.campaignId)}`;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
  const escapedPath = escapeTelegramHtml(`${baseUrl}${path}`);
  const html = `<p>${title}: ${amount} ETB ${action}.</p><p><a href="${escapedPath}">View campaign</a></p>`;
  await notifyBrandContacts({
    brandId: params.brandId,
    subject: "EYETAYE campaign balance update",
    message: `${message}\n${escapedPath}`,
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

export function notifyAdminBrandRefundRequested(params: {
  brandName: string;
  campaignTitle: string | null;
  fundingMethod: string;
  grossSantim: number;
  feeSantim: number;
  netSantim: number;
}): Promise<void> {
  const source = params.campaignTitle ?? "Brand Wallet withdrawal";
  return notifyAdmins(
    `<b>Brand refund requested</b>\n${escapeTelegramHtml(params.brandName)} · ${escapeTelegramHtml(source)}\nMethod: ${escapeTelegramHtml(params.fundingMethod)} · Gross: ${formatSantimAsDecimalEtb(params.grossSantim)} ETB · Fee: ${formatSantimAsDecimalEtb(params.feeSantim)} ETB · Pay: ${formatSantimAsDecimalEtb(params.netSantim)} ETB.`,
  );
}

export async function notifyBrandRefundPaid(params: {
  brandId: string;
  netSantim: number;
  providerRef: string;
}): Promise<void> {
  const amount = formatSantimAsDecimalEtb(params.netSantim);
  const reference = escapeTelegramHtml(params.providerRef);
  const message = `<b>Brand refund paid</b>\nYour manual bank refund of ${amount} ETB has been sent. Reference: ${reference}.`;
  const html = `<p>Your manual bank refund of ${amount} ETB has been sent.</p><p>Bank reference: ${reference}</p>`;
  await notifyBrandContacts({
    brandId: params.brandId,
    subject: "Your EYETAYE business refund has been paid",
    message,
    html,
  });
}

export async function notifyBrandRefundRequested(params: {
  brandId: string;
  netSantim: number;
}): Promise<void> {
  const amount = formatSantimAsDecimalEtb(params.netSantim);
  const message = `<b>Refund request received</b>\nYour request for ${amount} ETB is in the manual bank payout queue.`;
  await notifyBrandContacts({
    brandId: params.brandId,
    subject: "EYETAYE received your business refund request",
    message,
    html: `<p>Your request for ${amount} ETB is in the manual bank payout queue.</p>`,
  });
}

export async function notifyBrandRefundCancelled(params: {
  brandId: string;
  amountSantim: number;
  adminNote: string;
}): Promise<void> {
  const amount = formatSantimAsDecimalEtb(params.amountSantim);
  const note = escapeTelegramHtml(params.adminNote);
  const message = `<b>Brand refund request cancelled</b>\nYour ${amount} ETB request was cancelled. ${note}`;
  await notifyBrandContacts({
    brandId: params.brandId,
    subject: "EYETAYE business refund request update",
    message,
    html: `<p>Your ${amount} ETB bank refund request was cancelled.</p><p>${note}</p>`,
  });
}
