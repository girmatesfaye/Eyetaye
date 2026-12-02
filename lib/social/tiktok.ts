// TikTok Display API v2 OAuth client for video ownership, view stats, and token refresh.
import { decrypt, encrypt } from "../crypto-core";
import { prisma } from "../prisma";
import type { SocialStatsClient } from "./types";

const client: SocialStatsClient = {
  parsePostId(url: string) {
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== "tiktok.com" && !parsed.hostname.endsWith(".tiktok.com")) return null;
      return parsed.pathname.match(/\/video\/([0-9]+)/)?.[1] ?? null;
    } catch {
      return null;
    }
  },

  async fetchPostStats(account, postId) {
    const accessToken = decrypt(account.accessTokenEnc);
    const profileResponse = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id", {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!profileResponse.ok) throw new Error("TikTok could not verify the linked account.");
    const profile = await profileResponse.json() as { data?: { user?: { open_id?: string } } };
    const ownerId = profile.data?.user?.open_id;
    if (!ownerId) throw new Error("TikTok did not return the linked account ID.");

    const response = await fetch("https://open.tiktokapis.com/v2/video/query/?fields=id,create_time,view_count", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ filters: { video_ids: [postId] } }),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("TikTok could not return post statistics.");

    const data = await response.json() as { data?: { videos?: Array<{ id: string; create_time?: number; view_count?: number }> } };
    const video = data.data?.videos?.[0];
    if (!video) throw new Error("TikTok post was not found.");

    if (!video.create_time) throw new Error("TikTok did not return the post publish time.");

    return {
      ownerId,
      views: video.view_count ?? 0,
      etSharePct: null,
      publishedAt: new Date(video.create_time * 1000),
    };
  },

  async refreshAccessToken(account) {
    const refreshToken = account.refreshTokenEnc ? decrypt(account.refreshTokenEnc) : null;
    if (!refreshToken) throw new Error("TikTok refresh token is unavailable.");

    const response = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "refresh_token", client_key: process.env.TIKTOK_CLIENT_KEY ?? "", refresh_token: refreshToken }),
      cache: "no-store",
    });
    const data = await response.json() as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
    if (!response.ok || !data.access_token) throw new Error(data.error ?? "Could not refresh TikTok access.");

    const result = { accessToken: data.access_token, refreshToken: data.refresh_token, expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : undefined };
    await prisma.socialAccount.update({
      where: { id: account.id },
      data: {
        accessTokenEnc: encrypt(result.accessToken),
        refreshTokenEnc: result.refreshToken ? encrypt(result.refreshToken) : account.refreshTokenEnc,
        tokenExpiresAt: result.expiresAt,
      },
    });
    return result;
  },
};

export default client;
