// Admin API endpoint to list brand cash refund requests with status counts for the manual payout queue.

import { NextResponse } from "next/server";
import { BrandRefundStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin/http";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");
  const statusFilter =
    statusParam && Object.values(BrandRefundStatus).includes(statusParam as BrandRefundStatus)
      ? (statusParam as BrandRefundStatus)
      : undefined;

  const [items, countsRaw] = await Promise.all([
    prisma.brandRefundRequest.findMany({
      where: statusFilter ? { status: statusFilter } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        brand: { select: { id: true, name: true } },
        campaign: { select: { id: true, title: true } },
      },
      take: 100,
    }),
    prisma.brandRefundRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const counts = {
    PENDING: 0,
    PAID: 0,
    CANCELLED: 0,
  };
  for (const row of countsRaw) {
    counts[row.status] = row._count._all;
  }

  return NextResponse.json({ items, counts });
}
