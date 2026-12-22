import "server-only";

import type { z } from "zod";
import { profileUpdateSchema } from "./validation";
import { prisma } from "@/lib/prisma";

export async function getCreatorProfile(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, role: "CREATOR" },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      passwordHash: true,
      languages: true,
      categories: true,
      alertsEnabled: true,
      campaignAlertsEnabled: true,
      telegramChatId: true,
      telegramUsername: true,
      socialAccounts: {
        select: {
          id: true,
          platform: true,
          handle: true,
          isActive: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    emailRegistered: user.email !== null && user.passwordHash !== null,
    languages: user.languages,
    categories: user.categories,
    alertsEnabled: user.alertsEnabled,
    campaignAlertsEnabled: user.campaignAlertsEnabled,
    telegram: {
      connected: user.telegramChatId !== null,
      username: user.telegramUsername,
    },
    socialAccounts: user.socialAccounts.map((account) => ({
      id: account.id,
      platform: account.platform,
      handle: account.handle,
      isActive: account.isActive,
    })),
  };
}

export async function updateCreatorProfile(
  userId: string,
  data: z.infer<typeof profileUpdateSchema>,
) {
  return prisma.user.update({
    where: { id: userId },
    data,
    select: {
      name: true,
      username: true,
      languages: true,
      categories: true,
      alertsEnabled: true,
      campaignAlertsEnabled: true,
    },
  });
}