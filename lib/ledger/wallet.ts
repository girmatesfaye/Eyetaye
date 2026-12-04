// Server-side creator wallet snapshot aggregating ledger balances, withdrawals, and live pending clip estimates.
import "server-only";

import { estimateSubmissionEarningsSantim } from "@/lib/campaigns/live-stats-math";
import { prisma } from "@/lib/prisma";
import {
  getCreatorWalletBalance,
  type CreatorWalletBalance,
} from "./balance";

export interface WalletLedgerItem {
  id: string;
  entryType: "CREATOR_EARNING" | "PAYOUT_DEBIT" | "PAYOUT_REVERSAL";
  amountSantim: number;
  note: string | null;
  createdAt: string;
  campaign: { id: string; title: string } | null;
  withdrawal: { id: string; status: string; providerRef: string | null } | null;
}

export interface WalletWithdrawalItem {
  id: string;
  amountSantim: number;
  telebirrPhone: string;
  status: "PENDING" | "PAID" | "FAILED";
  providerRef: string | null;
  failureReason: string | null;
  createdAt: string;
  processedAt: string | null;
}

export interface CreatorWalletSnapshot {
  balances: CreatorWalletBalance;
  estimatedPendingSantim: number;
  activeApprovedClipsCount: number;
  profile: {
    telebirrPhone: string | null;
    isBanned: boolean;
    publicHandle: string | null;
  };
  ledgerEntries: WalletLedgerItem[];
  withdrawals: WalletWithdrawalItem[];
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
  const [user, balances, ledgerEntries, withdrawals, activeSubmissions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        telebirrPhone: true,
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
        entryType: {
          in: ["CREATOR_EARNING", "PAYOUT_DEBIT", "PAYOUT_REVERSAL"],
        },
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
        withdrawal: { select: { id: true, status: true, providerRef: true } },
      },
    }),
    prisma.withdrawalRequest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        amountSantim: true,
        telebirrPhone: true,
        status: true,
        providerRef: true,
        failureReason: true,
        createdAt: true,
        processedAt: true,
      },
    }),
    prisma.submission.findMany({
      where: {
        userId,
        status: "APPROVED",
        campaign: { status: { in: ["LIVE", "SETTLING"] } },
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
      telebirrPhone: user.telebirrPhone,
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
      withdrawal: entry.withdrawal,
    })),
    withdrawals: withdrawals.map((w) => ({
      id: w.id,
      amountSantim: w.amountSantim,
      telebirrPhone: w.telebirrPhone,
      status: w.status as WalletWithdrawalItem["status"],
      providerRef: w.providerRef,
      failureReason: w.failureReason,
      createdAt: w.createdAt.toISOString(),
      processedAt: w.processedAt ? w.processedAt.toISOString() : null,
    })),
  };
}
