// Instagram API (Unified Login) client for Reels ownership, view stats, and Ethiopia audience share.
import { decrypt, encrypt } from "../crypto-core";
import { prisma } from "../prisma";
import type { SocialStatsClient } from "./types";

async function fetchInstagramEtSharePct(
  accessToken: string,
  postId: string,
): Promise<number | null> {
  try {
    const response = await fetch(
      `https://graph.facebook.com/v23.0/${encodeURIComponent(postId)}/insights?metric=reach&breakdown=country&access_token=${encodeURIComponent(accessToken)}`,
      { cache: "no-store" },
    );
    if (!response.ok) return null;

    const payload = (await response.json()) as {
      data?: Array<{
        total_value?: {
          breakdowns?: Array<{
            results?: Array<{ dimension_values?: string[]; value?: number }>;
          }>;
        };
      }>;
    };
    const results = payload.data?.[0]?.total_value?.breakdowns?.[0]?.results;
    if (!results || results.length === 0) return null;

    let total = 0;
    let etTotal = 0;
    for (const row of results) {
      const value = Number(row.value ?? 0);
      total += value;
      if (row.dimension_values?.[0] === "ET") etTotal += value;
    }
    if (total <= 0) return null;
    return Math.round((etTotal / total) * 100);
  } catch {
    return null;
  }
}

const client: SocialStatsClient = {
  parsePostId(url: string) {
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== "instagram.com" && !parsed.hostname.endsWith(".instagram.com")) return null;
      return parsed.pathname.match(/^\/(?:reel|reels)\/([A-Za-z0-9_-]+)/)?.[1] ?? null;
    } catch {
      return null;
    }
  },

  async fetchPostStats(account, postId) {
    const accessToken = decrypt(account.accessTokenEnc);
    const fields = "id,timestamp,like_count,comments_count,views,owner{id,username}";
    const response = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(postId)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(accessToken)}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Instagram could not return post statistics.");

    const data = await response.json() as { id: string; timestamp?: string; views?: number; owner?: { id?: string } };
    if (!data.owner?.id || !data.timestamp) throw new Error("Instagram did not return complete post ownership and publish details.");
    const etSharePct = await fetchInstagramEtSharePct(accessToken, postId);

    return {
      ownerId: data.owner.id,
      views: data.views ?? 0,
      etSharePct,
      publishedAt: new Date(data.timestamp),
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
