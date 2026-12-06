import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/http";
import {
  parseDateRangeParams,
  summarizeLedgerEntries,
} from "@/lib/ledger/reconciliation";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const range = parseDateRangeParams(searchParams);
  if (!range.ok) {
    return NextResponse.json({ error: range.error }, { status: 400 });
  }

  const createdAtFilter =
    range.fromDate || range.toDate
      ? {
          ...(range.fromDate ? { gte: range.fromDate } : {}),
          ...(range.toDate ? { lte: range.toDate } : {}),
        }
      : undefined;

  const entries = await prisma.ledgerEntry.findMany({
    where: createdAtFilter ? { createdAt: createdAtFilter } : undefined,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      createdAt: true,
      entryType: true,
      amountSantim: true,
      brandId: true,
      brandRefundRequestId: true,
      actorId: true,
      campaignId: true,
      userId: true,
      submissionId: true,
      withdrawalId: true,
      depositRefCode: true,
      note: true,
    },
  });

  const summary = summarizeLedgerEntries(entries);

  return NextResponse.json({
    summary,
    recentEntries: entries.slice(0, 50).map((entry) => ({
      ...entry,
      createdAt: entry.createdAt.toISOString(),
    })),
  });
}
