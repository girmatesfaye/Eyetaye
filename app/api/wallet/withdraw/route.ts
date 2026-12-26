// On-demand automated creator withdrawal endpoint with row-locked balance debit and auto-reversal on failure.
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isEmailVerificationEnforced } from "@/lib/auth/email-verification";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { getSession } from "@/lib/auth/server";
import { getCreatorWalletBalance } from "@/lib/ledger/balance";
import { withdrawRequestSchema } from "@/lib/ledger/payout-validation";
import {
  getActivePayoutGateway,
  initiateCreatorPayout,
  PayoutProviderError,
  PayoutProviderNotConfiguredError,
} from "@/lib/payments/payouts";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator access required." }, { status: 403 });
  }

  if (await isRateLimited(`withdraw:${session.userId}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many withdrawal requests. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  if (isEmailVerificationEnforced()) {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { email: true, emailVerifiedAt: true },
    });
    if (user?.email && !user.emailVerifiedAt) {
      return NextResponse.json(
        { error: "Verify your email address before requesting a withdrawal." },
        { status: 403 },
      );
    }
  }

  const body = await request.json().catch(() => null);
  const parsed = withdrawRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid withdrawal request." },
      { status: 400 },
    );
  }

  const gateway = getActivePayoutGateway();
  if (!gateway) {
    return NextResponse.json(
      {
        error:
          "Automated payouts are not configured yet. Please check back once payout credentials are enabled.",
      },
      { status: 503 },
    );
  }

  const { payoutMethodId, amountSantim } = parsed.data;
  const idempotencyKey = `wd_${crypto.randomUUID()}`;

  type ReserveResult =
    | { ok: false; status: number; error: string }
    | {
        ok: true;
        withdrawal: {
          id: string;
          provider: "TELEBIRR" | "MPESA" | "BANK";
          accountName: string;
          accountNumber: string;
          bankCode: string | null;
          amountSantim: number;
          idempotencyKey: string;
        };
      };

  const reserved: ReserveResult = await prisma.$transaction(
    async (tx) => {
      // Lock the creator's user row so concurrent withdrawals cannot overdraw.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${session.userId} FOR UPDATE`;

      const method = await tx.creatorPayoutMethod.findFirst({
        where: { id: payoutMethodId, userId: session.userId },
        select: {
          id: true,
          provider: true,
          accountName: true,
          accountNumber: true,
          bankCode: true,
        },
      });
      if (!method) {
        return { ok: false, status: 404, error: "Selected payout method was not found." };
      }

      const balance = await getCreatorWalletBalance(session.userId, tx);
      if (amountSantim > balance.availableSantim) {
        return {
          ok: false,
          status: 400,
          error: "Withdrawal amount exceeds your available balance.",
        };
      }

      const withdrawal = await tx.withdrawalRequest.create({
        data: {
          userId: session.userId,
          payoutMethodId: method.id,
          provider: method.provider,
          gateway,
          accountName: method.accountName,
          accountNumber: method.accountNumber,
          bankCode: method.bankCode,
          amountSantim,
          feeSantim: 0,
          status: "PENDING",
          idempotencyKey,
        },
        select: {
          id: true,
          provider: true,
          accountName: true,
          accountNumber: true,
          bankCode: true,
          amountSantim: true,
          idempotencyKey: true,
        },
      });

      await tx.ledgerEntry.create({
        data: {
          userId: session.userId,
          withdrawalId: withdrawal.id,
          entryType: "PAYOUT_DEBIT",
          amountSantim: -amountSantim,
          note: `Creator withdrawal request via ${method.provider} (0% fee).`,
        },
      });

      return { ok: true, withdrawal };
    },
    { isolationLevel: "Serializable" },
  );

  if (!reserved.ok) {
    return NextResponse.json({ error: reserved.error }, { status: reserved.status });
  }

  try {
    const result = await initiateCreatorPayout(
      {
        withdrawalId: reserved.withdrawal.id,
        idempotencyKey: reserved.withdrawal.idempotencyKey,
        provider: reserved.withdrawal.provider,
        accountName: reserved.withdrawal.accountName,
        accountNumber: reserved.withdrawal.accountNumber,
        bankCode: reserved.withdrawal.bankCode,
        amountSantim: reserved.withdrawal.amountSantim,
        narration: `eyeta creator payout ${reserved.withdrawal.id}`,
      },
      gateway,
    );

    const updated = await prisma.withdrawalRequest.update({
      where: { id: reserved.withdrawal.id },
      data: {
        status: result.status,
        providerRef: result.providerRef,
        processedAt: result.status === "PAID" ? new Date() : null,
      },
      select: {
        id: true,
        status: true,
        amountSantim: true,
        feeSantim: true,
        provider: true,
        gateway: true,
        providerRef: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      { withdrawal: updated },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const failureReason =
      error instanceof PayoutProviderNotConfiguredError || error instanceof PayoutProviderError
        ? error.message
        : "Payout provider rejected the transfer.";

    const isDefinitiveRejection =
      error instanceof PayoutProviderNotConfiguredError ||
      (error instanceof PayoutProviderError && error.isDefinitive);

    if (!isDefinitiveRejection) {
      // Network timeout or 5xx may have succeeded upstream; keep debit reserved for webhook reconciliation.
      await prisma.withdrawalRequest.updateMany({
        where: { id: reserved.withdrawal.id, status: "PENDING" },
        data: {
          status: "PROCESSING",
          failureReason: `Awaiting confirmation: ${failureReason.slice(0, 260)}`,
        },
      });

      return NextResponse.json(
        {
          message:
            "Your withdrawal is being processed. We will confirm the final status automatically.",
          withdrawalId: reserved.withdrawal.id,
          status: "PROCESSING",
        },
        { status: 202, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    // Atomically claim the transition to FAILED so concurrent webhooks cannot double-reverse.
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.withdrawalRequest.updateMany({
        where: {
          id: reserved.withdrawal.id,
          status: { notIn: ["PAID", "FAILED"] },
        },
        data: {
          status: "FAILED",
          failureReason: failureReason.slice(0, 300),
          processedAt: new Date(),
        },
      });
      if (claimed.count !== 1) {
        return;
      }

      await tx.ledgerEntry.create({
        data: {
          userId: session.userId,
          withdrawalId: reserved.withdrawal.id,
          entryType: "PAYOUT_REVERSAL",
          amountSantim: reserved.withdrawal.amountSantim,
          note: `Automatic reversal after payout failure: ${failureReason.slice(0, 180)}`,
        },
      });
    });

    return NextResponse.json(
      { error: "Payout failed and your balance has been automatically restored." },
      { status: 502 },
    );
  }
}

