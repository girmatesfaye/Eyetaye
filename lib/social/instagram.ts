import { decrypt, encrypt } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import type { SocialStatsClient } from "./types";

const client: SocialStatsClient = {
  parsePostId(url: string) {
    const match = url.match(/instagram\.com\/reels?\/([A-Za-z0-9_-]+)/);
    return match?.[1] ?? null;
  },

  async fetchPostStats(account, postId) {
    const accessToken = decrypt(account.accessTokenEnc);
    const fields = "id,timestamp,like_count,comments_count,views,owner{id,username}";
    const response = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(postId)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(accessToken)}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Instagram could not return post statistics.");

    const data = await response.json() as { id: string; timestamp?: string; views?: number; owner?: { id?: string } };
    return {
      ownerId: data.owner?.id ?? account.platformUserId,
      views: data.views ?? 0,
      etSharePct: null,
      publishedAt: data.timestamp ? new Date(data.timestamp) : account.createdAt,
    };
  },

  async refreshAccessToken(account) {
    const accessToken = decrypt(account.accessTokenEnc);
    const response = await fetch(`https://graph.facebook.com/v23.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${encodeURIComponent(process.env.META_APP_ID ?? "")}&client_secret=${encodeURIComponent(process.env.META_APP_SECRET ?? "")}&fb_exchange_token=${encodeURIComponent(accessToken)}`, { cache: "no-store" });
    const data = await response.json() as { access_token?: string; expires_in?: number; error?: { message?: string } };
    if (!response.ok || !data.access_token) throw new Error(data.error?.message ?? "Could not refresh Instagram access.");

    const expiresAt = data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : undefined;
    await prisma.socialAccount.update({ where: { id: account.id }, data: { accessTokenEnc: encrypt(data.access_token), tokenExpiresAt: expiresAt } });
    return { accessToken: data.access_token, expiresAt };
  },
};

export default client;
