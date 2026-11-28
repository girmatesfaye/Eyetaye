import { getQueue, type TelegramCampaignBroadcastPayload } from "@/lib/queue";

export async function enqueueTelegramCampaignBroadcast(campaignId: string): Promise<string | null> {
  const boss = await getQueue();
  const payload: TelegramCampaignBroadcastPayload = {
    campaignId,
    scheduledAt: new Date().toISOString(),
  };
  return boss.send("telegram-campaign-broadcast", payload, { singletonKey: `campaign:${campaignId}` });
}
