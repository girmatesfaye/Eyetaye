// Server-side creator wallet snapshot aggregating ledger earnings and live pending clip estimates.
import "server-only";

import { estimateSubmissionEarningsSantim } from "@/lib/campaigns/live-stats-math";
import { prisma } from "@/lib/prisma";
import {
  getCreatorWalletBalance,
  type CreatorWalletBalance,
} from "./balance";

export interface WalletLedgerItem {
  id: string;
  entryType: "CREATOR_EARNING";
  amountSantim: number;
  note: string | null;
  createdAt: string;
  campaign: { id: string; title: string } | null;
}

export interface CreatorWalletSnapshot {
  balances: CreatorWalletBalance;
  estimatedPendingSantim: number;
  activeApprovedClipsCount: number;
  profile: {
    isBanned: boolean;
    publicHandle: string | null;
  };
  ledgerEntries: WalletLedgerItem[];
}

function formatPublicHandle(
  telegramUsername: string | null,
  socialHandle: string | null,
): string | null {
  const raw = telegramUsername ?? socialHandle;
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
}

export async function getCreatorWalletSnapshot(
  userId: string,
): Promise<CreatorWalletSnapshot | null> {
  const [user, balances, ledgerEntries, activeSubmissions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        isBanned: true,
        telegramUsername: true,
        socialAccounts: {
          where: { isActive: true },
          select: { handle: true },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
      },
    }),
    getCreatorWalletBalance(userId),
    prisma.ledgerEntry.findMany({
      where: {
        userId,
        entryType: "CREATOR_EARNING",
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        entryType: true,
        amountSantim: true,
        note: true,
        createdAt: true,
        campaign: { select: { id: true, title: true } },
      },
    }),
    prisma.submission.findMany({
      where: {
        userId,
        status: "APPROVED",
        campaign: { status: { in: ["LIVE", "SETTLING"] }, fundingMode: "PREPAID" },
      },
      select: {
        baselineViews: true,
        latestViews: true,
        campaign: {
          select: {
            minViews: true,
            flatFeeSantim: true,
            cpmSantim: true,
            capPerPostSantim: true,
          },
        },
      },
    }),
  ]);

  if (!user) return null;

  let estimatedPendingSantim = 0;
  for (const sub of activeSubmissions) {
    estimatedPendingSantim += estimateSubmissionEarningsSantim({
      baselineViews: sub.baselineViews,
      latestViews: sub.latestViews,
      minViews: sub.campaign.minViews,
      flatFeeSantim: sub.campaign.flatFeeSantim,
      cpmSantim: sub.campaign.cpmSantim,
      capPerPostSantim: sub.campaign.capPerPostSantim,
    }).estimatedSantim;
  }

  return {
    balances,
    estimatedPendingSantim,
    activeApprovedClipsCount: activeSubmissions.length,
    profile: {
      isBanned: user.isBanned,
      publicHandle: formatPublicHandle(
        user.telegramUsername,
        user.socialAccounts[0]?.handle ?? null,
      ),
    },
    ledgerEntries: ledgerEntries.map((entry) => ({
      id: entry.id,
      entryType: entry.entryType as WalletLedgerItem["entryType"],
      amountSantim: entry.amountSantim,
      note: entry.note,
      createdAt: entry.createdAt.toISOString(),
      campaign: entry.campaign,
    })),
  };
}
