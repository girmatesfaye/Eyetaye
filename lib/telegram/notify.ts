import { sendTelegramMessage } from "@/lib/telegram/client";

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
