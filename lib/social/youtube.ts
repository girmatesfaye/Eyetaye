import { decrypt, encrypt } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import type { SocialStatsClient } from "./types";

const client: SocialStatsClient = {
  parsePostId(url: string) {
    const match = url.match(/(?:youtube\.com\/shorts\/|youtu\.be\/)([A-Za-z0-9_-]+)/);
    return match?.[1] ?? null;
  },

  async fetchPostStats(account, postId) {
    const accessToken = decrypt(account.accessTokenEnc);
    const response = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(postId)}&access_token=${encodeURIComponent(accessToken)}`, { cache: "no-store" });
    if (!response.ok) throw new Error("YouTube could not return post statistics.");

    const data = await response.json() as { items?: Array<{ id: string; snippet?: { publishedAt?: string; channelId?: string }; statistics?: { viewCount?: string } }> };
    const video = data.items?.[0];
    if (!video) throw new Error("YouTube Short was not found.");

    return {
      ownerId: video.snippet?.channelId ?? account.platformUserId,
      views: Number(video.statistics?.viewCount ?? 0),
      etSharePct: null,
      publishedAt: video.snippet?.publishedAt ? new Date(video.snippet.publishedAt) : account.createdAt,
    };
  },

  async refreshAccessToken(account) {
    const refreshToken = account.refreshTokenEnc ? decrypt(account.refreshTokenEnc) : null;
    if (!refreshToken) throw new Error("YouTube refresh token is unavailable.");

    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "refresh_token", client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", refresh_token: refreshToken }),
      cache: "no-store",
    });
    const data = await response.json() as { access_token?: string; expires_in?: number; error_description?: string };
    if (!response.ok || !data.access_token) throw new Error(data.error_description ?? "Could not refresh YouTube access.");

    const expiresAt = data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : undefined;
    await prisma.socialAccount.update({ where: { id: account.id }, data: { accessTokenEnc: encrypt(data.access_token), tokenExpiresAt: expiresAt } });
    return { accessToken: data.access_token, expiresAt };
  },
};

export default client;
