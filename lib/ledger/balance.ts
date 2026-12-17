import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  computeCreatorWalletBalance,
  type CreatorWalletBalance,
} from "./balance-math";

export {
  computeCreatorWalletBalance,
  parseEtbToSantim,
  type CreatorWalletBalance,
} from "./balance-math";

type DbClient = PrismaClient | Prisma.TransactionClient;

/**
 * Computes a creator's wallet balances directly from `ledger_entries`.
 * Accepts an optional transaction client so callers can compute inside a
 * serializable or row-locked transaction.
 */
export async function getCreatorWalletBalance(
  userId: string,
  db: DbClient = prisma,
): Promise<CreatorWalletBalance> {
  const ledgerGroups = await db.ledgerEntry.groupBy({
    by: ["entryType"],
    where: {
      userId,
      entryType: "CREATOR_EARNING",
    },
    _sum: { amountSantim: true },
  });

  return computeCreatorWalletBalance(
    ledgerGroups.map((group) => ({
      entryType: group.entryType,
      amountSantim: group._sum.amountSantim ?? 0,
    })),
  );
}
