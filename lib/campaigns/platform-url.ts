import type { SocialPlatform } from "@prisma/client";
import { socialStatsClients } from "@/lib/social/stats";

export class PlatformUrlError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export function parseCampaignPlatform(postUrl: string) {
  let url: URL;
  try {
    url = new URL(postUrl);
  } catch {
    throw new PlatformUrlError("Enter a valid public post URL.");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new PlatformUrlError("Post URLs must use HTTP or HTTPS.");
  }

  const hostname = url.hostname.toLowerCase();
  let platform: SocialPlatform;
  if (hostname === "tiktok.com" || hostname.endsWith(".tiktok.com")) platform = "TIKTOK";
  else if (hostname === "instagram.com" || hostname.endsWith(".instagram.com")) platform = "INSTAGRAM";
  else if (hostname === "youtube.com" || hostname.endsWith(".youtube.com") || hostname === "youtu.be") platform = "YOUTUBE";
  else throw new PlatformUrlError("Use a TikTok, Instagram Reel, or YouTube Short URL.");

  const postId = socialStatsClients[platform].parsePostId(postUrl);
  if (!postId) throw new PlatformUrlError("This URL does not look like a supported post.");
  return { platform, postId };
}
