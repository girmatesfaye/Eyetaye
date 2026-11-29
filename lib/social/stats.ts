import "server-only";

import type { SocialPlatform } from "@prisma/client";
import instagram from "./instagram";
import tiktok from "./tiktok";
import youtube from "./youtube";

export const socialStatsClients = {
  TIKTOK: tiktok,
  INSTAGRAM: instagram,
  YOUTUBE: youtube,
} satisfies Record<SocialPlatform, typeof tiktok>;