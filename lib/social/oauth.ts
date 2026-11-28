import type { SocialPlatform } from "@prisma/client";
import { encrypt } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";

export interface OAuthIdentity {
  platform: SocialPlatform;
  platformUserId: string;
  handle: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
}

export async function upsertSocialIdentity(userId: string, identity: OAuthIdentity) {
  const existing = await prisma.socialAccount.findUnique({
    where: { platform_platformUserId: { platform: identity.platform, platformUserId: identity.platformUserId } },
  });
  if (existing && existing.userId !== userId) {
    return { conflict: true as const };
  }

  const account = await prisma.socialAccount.upsert({
    where: { platform_platformUserId: { platform: identity.platform, platformUserId: identity.platformUserId } },
    create: {
      userId,
      platform: identity.platform,
      platformUserId: identity.platformUserId,
      handle: identity.handle,
      accessTokenEnc: encrypt(identity.accessToken),
      refreshTokenEnc: identity.refreshToken ? encrypt(identity.refreshToken) : null,
      tokenExpiresAt: identity.expiresAt,
      isActive: true,
    },
    update: {
      handle: identity.handle,
      accessTokenEnc: encrypt(identity.accessToken),
      refreshTokenEnc: identity.refreshToken ? encrypt(identity.refreshToken) : null,
      tokenExpiresAt: identity.expiresAt,
      isActive: true,
    },
  });
  return { account, conflict: false as const };
}
