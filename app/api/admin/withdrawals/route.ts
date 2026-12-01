import { NextResponse } from "next/server";
import { WithdrawalStatus } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin/http";
import { formatSantimAsDecimalEtb } from "@/lib/ledger/reconciliation";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";

const VALID_STATUSES = new Set<string>(Object.values(WithdrawalStatus));

function resolveCreatorName(user: {
  id: string;
  email: string | null;
  telegramUsername: string | null;
}): string {
  if (user.telegramUsername) {
    return `@${user.telegramUsername}`;
  }
  if (user.email) {
    return user.email;
  }
  return user.id;
}

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const statusParam = (searchParams.get("status") ?? "PENDING").toUpperCase();

  if (statusParam !== "ALL" && !VALID_STATUSES.has(statusParam)) {
    return NextResponse.json(
      { error: "Invalid withdrawal status filter." },
      { status: 400 },
    );
  }

  const where =
    statusParam === "ALL"
      ? undefined
      : { status: statusParam as WithdrawalStatus };

  const [withdrawals, groupedCounts] = await Promise.all([
    prisma.withdrawalRequest.findMany({
      where,
      orderBy: { createdAt: statusParam === "PENDING" ? "asc" : "desc" },
      take: 200,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            telegramUsername: true,
          },
        },
        processedBy: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    }),
    prisma.withdrawalRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const counts: Record<WithdrawalStatus, number> = {
    PENDING: 0,
    PAID: 0,
    FAILED: 0,
  };
  for (const row of groupedCounts) {
    counts[row.status] = row._count._all;
  }

  return NextResponse.json({
    withdrawals: withdrawals.map((w) => ({
      id: w.id,
      userId: w.userId,
      creatorName: resolveCreatorName(w.user),
      creatorEmail: w.user.email,
      creatorTelegramUsername: w.user.telegramUsername,
      telebirrPhone: w.telebirrPhone,
      amountSantim: w.amountSantim,
      amountEtb: formatEtb(w.amountSantim),
      amountDecimalEtb: formatSantimAsDecimalEtb(w.amountSantim),
      status: w.status,
      providerRef: w.providerRef,
      failureReason: w.failureReason,
      createdAt: w.createdAt.toISOString(),
      processedAt: w.processedAt ? w.processedAt.toISOString() : null,
      processedBy: w.processedBy,
    })),
    counts,
  });
}
