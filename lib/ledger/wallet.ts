// Server-side creator wallet snapshot aggregating ledger earnings, payout methods, withdrawals, and live clip estimates.
import "server-only";

import type { PayoutGateway, PayoutProvider, WithdrawalStatus } from "@prisma/client";
import { estimateSubmissionEarningsSantim } from "@/lib/campaigns/live-stats-math";
import { getActivePayoutGateway } from "@/lib/payments/payouts";
import { prisma } from "@/lib/prisma";
import { maskAccountNumber } from "./payout-validation";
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
}

export interface WalletPayoutMethodItem {
  id: string;
  provider: PayoutProvider;
  accountName: string;
  maskedAccountNumber: string;
  bankCode: string | null;
  label: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface WalletWithdrawalItem {
  id: string;
  provider: PayoutProvider;
  gateway: PayoutGateway;
  accountName: string;
  maskedAccountNumber: string;
  amountSantim: number;
  feeSantim: number;
  status: WithdrawalStatus;
  providerRef: string | null;
  failureReason: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface CreatorWalletSnapshot {
  balances: CreatorWalletBalance;
  estimatedPendingSantim: number;
  activeApprovedClipsCount: number;
  payoutGatewayConfigured: boolean;
  activeGateway: PayoutGateway | null;
  profile: {
    isBanned: boolean;
    publicHandle: string | null;
  };
  payoutMethods: WalletPayoutMethodItem[];
  withdrawals: WalletWithdrawalItem[];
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
  const [user, balances, ledgerEntries, payoutMethods, withdrawals, activeSubmissions] =
    await Promise.all([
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
          entryType: { in: ["CREATOR_EARNING", "PAYOUT_DEBIT", "PAYOUT_REVERSAL"] },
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
      prisma.creatorPayoutMethod.findMany({
        where: { userId },
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          provider: true,
          accountName: true,
          accountNumber: true,
          bankCode: true,
          label: true,
          isDefault: true,
          createdAt: true,
        },
      }),
      prisma.withdrawalRequest.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          provider: true,
          gateway: true,
          accountName: true,
          accountNumber: true,
          amountSantim: true,
          feeSantim: true,
          status: true,
          providerRef: true,
          failureReason: true,
          processedAt: true,
          createdAt: true,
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

  const activeGateway = getActivePayoutGateway();

  return {
    balances,
    estimatedPendingSantim,
    activeApprovedClipsCount: activeSubmissions.length,
    payoutGatewayConfigured: activeGateway !== null,
    activeGateway,
    profile: {
      isBanned: user.isBanned,
      publicHandle: formatPublicHandle(
        user.telegramUsername,
        user.socialAccounts[0]?.handle ?? null,
      ),
    },
    payoutMethods: payoutMethods.map((method) => ({
      id: method.id,
      provider: method.provider,
      accountName: method.accountName,
      maskedAccountNumber: maskAccountNumber(method.accountNumber),
      bankCode: method.bankCode,
      label: method.label,
      isDefault: method.isDefault,
      createdAt: method.createdAt.toISOString(),
    })),
    withdrawals: withdrawals.map((w) => ({
      id: w.id,
      provider: w.provider,
      gateway: w.gateway,
      accountName: w.accountName,
      maskedAccountNumber: maskAccountNumber(w.accountNumber),
      amountSantim: w.amountSantim,
      feeSantim: w.feeSantim,
      status: w.status,
      providerRef: w.providerRef,
      failureReason: w.failureReason,
      processedAt: w.processedAt?.toISOString() ?? null,
      createdAt: w.createdAt.toISOString(),
    })),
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
