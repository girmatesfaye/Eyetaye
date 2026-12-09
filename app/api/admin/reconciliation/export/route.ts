import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/http";
import {
  buildReconciliationCsv,
  parseDateRangeParams,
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
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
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

  const csv = buildReconciliationCsv({
    entries,
    from: range.fromRaw,
    to: range.toRaw,
  });

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `eyetaye-reconciliation-${stamp}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
