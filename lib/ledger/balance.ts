import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  computeCreatorWalletBalance,
  type CreatorWalletBalance,
} from "./balance-math";

export {
  MIN_WITHDRAWAL_SANTIM,
  computeCreatorWalletBalance,
  parseEtbToSantim,
  type CreatorWalletBalance,
} from "./balance-math";

type DbClient = PrismaClient | Prisma.TransactionClient;

/**
 * Computes a creator's wallet balances directly from `ledger_entries` and
 * `withdrawal_requests`. Accepts an optional transaction client so callers
 * can compute inside a serializable or row-locked transaction.
 */
export async function getCreatorWalletBalance(
  userId: string,
  db: DbClient = prisma,
): Promise<CreatorWalletBalance> {
  const [ledgerGroups, withdrawalGroups] = await Promise.all([
    db.ledgerEntry.groupBy({
      by: ["entryType"],
      where: {
        userId,
        entryType: {
          in: ["CREATOR_EARNING", "PAYOUT_REVERSAL", "PAYOUT_DEBIT"],
        },
      },
      _sum: { amountSantim: true },
    }),
    db.withdrawalRequest.groupBy({
      by: ["status"],
      where: {
        userId,
        status: {
          in: ["PAID", "PENDING"],
        },
      },
      _sum: { amountSantim: true },
    }),
  ]);

  return computeCreatorWalletBalance(
    ledgerGroups.map((group) => ({
      entryType: group.entryType,
      amountSantim: group._sum.amountSantim ?? 0,
    })),
    withdrawalGroups.map((group) => ({
      status: group.status,
      amountSantim: group._sum.amountSantim ?? 0,
    })),
  );
}
