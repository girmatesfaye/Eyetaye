import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/http";
import {
  LEDGER_ENTRY_TYPES,
  type LedgerEntryTypeValue,
  parseDateRangeParams,
  summarizeLedgerEntries,
} from "@/lib/ledger/reconciliation";
import { prisma } from "@/lib/prisma";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const range = parseDateRangeParams(searchParams);
  if (!range.ok) {
    return NextResponse.json({ error: range.error }, { status: 400 });
  }

  const rawPage = Number(searchParams.get("page") ?? "1");
  const rawPageSize = Number(searchParams.get("pageSize") ?? String(DEFAULT_PAGE_SIZE));
  const pageSize = Number.isFinite(rawPageSize)
    ? Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(rawPageSize)))
    : DEFAULT_PAGE_SIZE;
  const requestedPage = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;

  const entryTypeParam = searchParams.get("entryType")?.trim() || null;
  const validEntryType =
    entryTypeParam &&
    (LEDGER_ENTRY_TYPES as readonly string[]).includes(entryTypeParam)
      ? (entryTypeParam as LedgerEntryTypeValue)
      : null;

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
  const filteredEntries = validEntryType
    ? entries.filter((entry) => entry.entryType === validEntryType)
    : entries;

  const totalEntries = filteredEntries.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedEntries = filteredEntries.slice(startIndex, startIndex + pageSize);

  return NextResponse.json({
    summary,
    pagination: {
      page: safePage,
      pageSize,
      totalEntries,
      totalPages,
    },
    recentEntries: paginatedEntries.map((entry) => ({
      ...entry,
      createdAt: entry.createdAt.toISOString(),
    })),
  });
}
