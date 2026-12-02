// Background worker jobs for proactively refreshing expiring social OAuth tokens.
import type { PgBoss } from "pg-boss";
import { prisma } from "../../lib/prisma";
import { socialStatsClients } from "../../lib/social/clients";

const REFRESH_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Refreshes the OAuth access token for a single active social account. */
export async function runOAuthTokenRefresh(socialAccountId: string): Promise<boolean> {
  const account = await prisma.socialAccount.findUnique({
    where: { id: socialAccountId },
  });
  if (!account || !account.isActive) return false;

  await socialStatsClients[account.platform].refreshAccessToken(account);
  return true;
}

/** Enqueues refresh jobs for active social accounts expiring within 24 hours. */
export async function runOAuthTokenRefreshSweep(boss: PgBoss): Promise<number> {
  const cutoff = new Date(Date.now() + REFRESH_WINDOW_MS);
  const expiring = await prisma.socialAccount.findMany({
    where: {
      isActive: true,
      tokenExpiresAt: { lte: cutoff },
      OR: [
        { platform: "INSTAGRAM" },
        { refreshTokenEnc: { not: null } },
      ],
    },
    select: { id: true },
  });

  let enqueued = 0;
  for (const account of expiring) {
    await boss.send(
      "oauth-token-refresh",
      { socialAccountId: account.id },
      { singletonKey: `oauth-refresh:${account.id}` },
    );
    enqueued += 1;
  }

  return enqueued;
}

