import { NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonRequest, requireAdminApi } from "@/lib/admin/http";
import { prisma } from "@/lib/prisma";
import { notifyPayoutSent } from "@/lib/telegram/notify";
import { formatEtb } from "@/lib/utils";

const markPaidSchema = z.object({
  providerRef: z
    .string()
    .trim()
    .min(1, "Telebirr transaction reference is required.")
    .max(120, "Telebirr transaction reference is too long."),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { id } = await params;

  const parsed = await parseJsonRequest(request, markPaidSchema);
  if (!parsed.success) return parsed.response;

  const { providerRef } = parsed.data;
  const processedAt = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.withdrawalRequest.findUnique({
      where: { id },
      include: {
        user: { select: { telegramChatId: true } },
      },
    });

    if (!existing) {
      return { kind: "not_found" as const };
    }

    if (existing.status !== "PENDING") {
      return { kind: "already_processed" as const };
    }

    const claimed = await tx.withdrawalRequest.updateMany({
      where: { id, status: "PENDING" },
      data: {
        status: "PAID",
        providerRef,
        processedById: auth.session.userId,
        processedAt,
      },
    });

    if (claimed.count === 0) {
      return { kind: "already_processed" as const };
    }

    const updated = await tx.withdrawalRequest.findUnique({
      where: { id },
    });

    return {
      kind: "ok" as const,
      withdrawal: updated,
      telegramChatId: existing.user.telegramChatId,
      amountSantim: existing.amountSantim,
    };
  });

  if (result.kind === "not_found") {
    return NextResponse.json(
      { error: "Withdrawal request not found." },
      { status: 404 },
    );
  }

  if (result.kind === "already_processed") {
    return NextResponse.json(
      { error: "Withdrawal request has already been processed." },
      { status: 409 },
    );
  }

  void notifyPayoutSent(
    result.telegramChatId,
    formatEtb(result.amountSantim),
    providerRef,
  );

  return NextResponse.json({ withdrawal: result.withdrawal });
}
