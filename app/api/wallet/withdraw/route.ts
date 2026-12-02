// Creator Telebirr withdrawal request endpoint with row-locked balance check and optional email verification gate.
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isEmailVerificationEnforced } from "@/lib/auth/email-verification";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { getSession } from "@/lib/auth/server";
import {
  MIN_WITHDRAWAL_SANTIM,
  getCreatorWalletBalance,
} from "@/lib/ledger/balance";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";

const withdrawSchema = z.object({
  amountSantim: z
    .number()
    .int("Withdrawal amount must be an integer in santim.")
    .min(
      MIN_WITHDRAWAL_SANTIM,
      `Minimum withdrawal is ${formatEtb(MIN_WITHDRAWAL_SANTIM)}.`,
    ),
});

class WithdrawalError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator access required." }, { status: 403 });
  }
  if (await isRateLimited(`withdraw:${session.userId}`, 5)) {
    return NextResponse.json(
      { error: "Too many withdrawal requests. Try again later." },
      { status: 429 },
    );
  }

  const parsed = withdrawSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return NextResponse.json(
      { error: firstIssue ?? "Invalid withdrawal amount." },
      { status: 400 },
    );
  }

  const { amountSantim } = parsed.data;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const lockedUsers = await tx.$queryRaw<
          Array<{
            id: string;
            email: string | null;
            emailVerifiedAt: Date | null;
            isBanned: boolean;
            telebirrPhone: string | null;
          }>
        >`SELECT id, email, "emailVerifiedAt", "isBanned", "telebirrPhone" FROM "User" WHERE id = ${session.userId} FOR UPDATE`;

        const user = lockedUsers[0];
        if (!user) {
          throw new WithdrawalError(404, "Creator account not found.");
        }
        if (user.isBanned) {
          throw new WithdrawalError(
            403,
            "Your account is suspended from requesting withdrawals.",
          );
        }
        if (isEmailVerificationEnforced() && user.email && !user.emailVerifiedAt) {
          throw new WithdrawalError(
            403,
            "Verify your email address before requesting a withdrawal.",
          );
        }
        if (!user.telebirrPhone) {
          throw new WithdrawalError(
            400,
            "Add your Telebirr phone number in Profile before requesting a withdrawal.",
          );
        }

        const currentBalances = await getCreatorWalletBalance(session.userId, tx);
        if (amountSantim > currentBalances.availableSantim) {
          throw new WithdrawalError(
            400,
            `Insufficient available balance (${formatEtb(currentBalances.availableSantim)} available).`,
          );
        }

        const withdrawal = await tx.withdrawalRequest.create({
          data: {
            userId: session.userId,
            amountSantim,
            telebirrPhone: user.telebirrPhone,
            status: "PENDING",
          },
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
        });

        await tx.ledgerEntry.create({
          data: {
            userId: session.userId,
            withdrawalId: withdrawal.id,
            entryType: "PAYOUT_DEBIT",
            amountSantim: -amountSantim,
            note: "Telebirr withdrawal request",
          },
        });

        const updatedBalances = await getCreatorWalletBalance(session.userId, tx);

        return {
          withdrawal: {
            ...withdrawal,
            createdAt: withdrawal.createdAt.toISOString(),
            processedAt: withdrawal.processedAt
              ? withdrawal.processedAt.toISOString()
              : null,
          },
          balances: updatedBalances,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    return NextResponse.json(result, {
      status: 201,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof WithdrawalError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        { error: "Concurrent withdrawal detected. Please try again." },
        { status: 409 },
      );
    }
    throw error;
  }
}
