// YouTube Data & Analytics OAuth client for Shorts ownership, view stats, and Ethiopia audience share.
import { decrypt, encrypt } from "../crypto-core";
import { prisma } from "../prisma";
import type { SocialStatsClient } from "./types";

async function fetchYouTubeEtSharePct(
  accessToken: string,
  postId: string,
  publishedAtIso: string,
): Promise<number | null> {
  try {
    const startDate = publishedAtIso.slice(0, 10);
    const endDate = new Date().toISOString().slice(0, 10);
    const params = new URLSearchParams({
      ids: "channel==MINE",
      startDate,
      endDate,
      metrics: "views",
      dimensions: "country",
      filters: `video==${postId}`,
    });
    const response = await fetch(
      `https://youtubeanalytics.googleapis.com/v2/reports?${params.toString()}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      },
    );
    if (!response.ok) return null;

    const data = (await response.json()) as {
      rows?: Array<[string, number]>;
    };
    if (!data.rows || data.rows.length === 0) return null;

    let totalViews = 0;
    let etViews = 0;
    for (const [country, views] of data.rows) {
      const count = Number(views ?? 0);
      totalViews += count;
      if (country === "ET") etViews += count;
    }
    if (totalViews <= 0) return null;
    return Math.round((etViews / totalViews) * 100);
  } catch {
    return null;
  }
}

const client: SocialStatsClient = {
  parsePostId(url: string) {
    try {
      const parsed = new URL(url);
      if (parsed.hostname === "youtu.be") return parsed.pathname.match(/^\/([A-Za-z0-9_-]+)/)?.[1] ?? null;
      if (parsed.hostname !== "youtube.com" && !parsed.hostname.endsWith(".youtube.com")) return null;
      return parsed.pathname.match(/^\/shorts\/([A-Za-z0-9_-]+)/)?.[1] ?? null;
    } catch {
      return null;
    }
  },

  async fetchPostStats(account, postId) {
    const accessToken = decrypt(account.accessTokenEnc);
    const response = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(postId)}&access_token=${encodeURIComponent(accessToken)}`, { cache: "no-store" });
    if (!response.ok) throw new Error("YouTube could not return post statistics.");

    const data = await response.json() as { items?: Array<{ id: string; snippet?: { publishedAt?: string; channelId?: string }; statistics?: { viewCount?: string } }> };
    const video = data.items?.[0];
    if (!video) throw new Error("YouTube Short was not found.");
    if (!video.snippet?.channelId || !video.snippet.publishedAt) throw new Error("YouTube did not return complete post ownership and publish details.");

    const etSharePct = await fetchYouTubeEtSharePct(
      accessToken,
      postId,
      video.snippet.publishedAt,
    );

    return {
      ownerId: video.snippet.channelId,
      views: Number(video.statistics?.viewCount ?? 0),
      etSharePct,
      publishedAt: new Date(video.snippet.publishedAt),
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
