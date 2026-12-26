// HMAC-SHA256 verified webhook endpoint reconciling asynchronous creator payout outcomes.
import { NextResponse } from "next/server";
import { verifyPayoutWebhookSignature } from "@/lib/payments/payouts";
import { prisma } from "@/lib/prisma";

interface PayoutWebhookPayload {
  reference?: string;
  idempotencyKey?: string;
  providerRef?: string;
  status?: string;
  failureReason?: string;
}

function getWebhookSecret(): string | null {
  return (
    process.env.PAYOUT_WEBHOOK_SECRET?.trim() ||
    process.env.CHAPA_WEBHOOK_SECRET?.trim() ||
    process.env.JAMI_WEBHOOK_SECRET?.trim() ||
    null
  );
}

export async function POST(request: Request) {
  const secret = getWebhookSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "Payout webhook secret is not configured." },
      { status: 500 },
    );
  }

  const rawBody = await request.text();
  const signature =
    request.headers.get("x-payout-signature") ??
    request.headers.get("x-chapa-signature") ??
    request.headers.get("chapa-signature");

  if (!verifyPayoutWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: PayoutWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as PayoutWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const reference = payload.reference?.trim() || payload.idempotencyKey?.trim();
  const normalizedStatus = payload.status?.trim().toLowerCase();

  if (!reference || !normalizedStatus) {
    return NextResponse.json(
      { error: "Missing reference or status." },
      { status: 400 },
    );
  }

  const isPaid =
    normalizedStatus === "paid" ||
    normalizedStatus === "success" ||
    normalizedStatus === "completed";
  const isFailed =
    normalizedStatus === "failed" ||
    normalizedStatus === "reversed" ||
    normalizedStatus === "rejected";

  if (!isPaid && !isFailed) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const outcome = await prisma.$transaction(async (tx) => {
    const withdrawal = await tx.withdrawalRequest.findFirst({
      where: {
        OR: [{ idempotencyKey: reference }, { providerRef: reference }],
      },
      select: {
        id: true,
        userId: true,
        amountSantim: true,
        status: true,
        providerRef: true,
      },
    });

    if (!withdrawal) {
      return { found: false as const };
    }

    if (withdrawal.status === "PAID" || withdrawal.status === "FAILED") {
      return { found: true as const, alreadyFinalized: true as const };
    }

    if (isPaid) {
      const claimed = await tx.withdrawalRequest.updateMany({
        where: {
          id: withdrawal.id,
          status: { notIn: ["PAID", "FAILED"] },
        },
        data: {
          status: "PAID",
          providerRef: payload.providerRef?.trim() || withdrawal.providerRef || reference,
          processedAt: new Date(),
        },
      });
      if (claimed.count !== 1) {
        return { found: true as const, alreadyFinalized: true as const };
      }
      return { found: true as const, status: "PAID" as const };
    }

    const reason =
      payload.failureReason?.trim().slice(0, 300) ||
      "Payout provider reported transfer failure.";

    // Atomically claim the transition to FAILED so duplicate webhooks cannot double-reverse.
    const claimed = await tx.withdrawalRequest.updateMany({
      where: {
        id: withdrawal.id,
        status: { notIn: ["PAID", "FAILED"] },
      },
      data: {
        status: "FAILED",
        failureReason: reason,
        providerRef: payload.providerRef?.trim() || withdrawal.providerRef,
        processedAt: new Date(),
      },
    });
    if (claimed.count !== 1) {
      return { found: true as const, alreadyFinalized: true as const };
    }

    await tx.ledgerEntry.create({
      data: {
        userId: withdrawal.userId,
        withdrawalId: withdrawal.id,
        entryType: "PAYOUT_REVERSAL",
        amountSantim: withdrawal.amountSantim,
        note: `Automatic reversal from payout webhook: ${reason.slice(0, 180)}`,
      },
    });

    return { found: true as const, status: "FAILED" as const };
  });

  if (!outcome.found) {
    return NextResponse.json({ error: "Withdrawal not found." }, { status: 404 });
  }

  return NextResponse.json({ received: true, ...outcome });
}

