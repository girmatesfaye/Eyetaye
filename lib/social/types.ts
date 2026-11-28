import type { SocialAccount } from "@prisma/client";

export interface PostStats {
  ownerId: string;
  views: number;
  etSharePct: number | null;
  publishedAt: Date;
}

export interface SocialStatsClient {
  parsePostId(url: string): string | null;
  fetchPostStats(account: SocialAccount, postId: string): Promise<PostStats>;
  refreshAccessToken(account: SocialAccount): Promise<{ accessToken: string; refreshToken?: string; expiresAt?: Date }>;
}
