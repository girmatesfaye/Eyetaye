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
        processedBy: { select: { id: true, name: true, email: true } },
        requestedBy: { select: { id: true, name: true, email: true } },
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

  const [unclaimedCampaigns, walletBalance] = await Promise.all([
    prisma.campaign.findMany({
      where: {
        status: "CLOSED",
        refundRequests: { none: { status: { in: ["PENDING", "PAID"] } } },
        walletTransactions: {
          none: { type: { in: ["CREDIT_FROM_CAMPAIGN", "AUTO_CREDIT_14D"] } },
        },
        ledgerEntries: { some: { entryType: "BRAND_REFUND" } },
      },
      orderBy: { closedAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        closedAt: true,
        brand: { select: { id: true, name: true } },
        ledgerEntries: {
          where: { entryType: { in: ["BRAND_REFUND", "BRAND_DEPOSIT"] } },
          select: { entryType: true, amountSantim: true, jamiSessionId: true },
        },
        walletTransactions: {
          where: { type: "DEBIT_TO_CAMPAIGN" },
          select: { id: true },
        },
      },
    }),
    prisma.brandWalletTransaction.groupBy({
      by: ["brandId"],
      _sum: { amountSantim: true },
    }),
  ]);

  return NextResponse.json({
    items,
    counts,
    unclaimed: unclaimedCampaigns.map((campaign) => {
      const amountSantim = Math.abs(
        campaign.ledgerEntries
          .filter((entry) => entry.entryType === "BRAND_REFUND")
          .reduce((sum, entry) => sum + entry.amountSantim, 0),
      );
      const deposit = campaign.ledgerEntries.find((entry) => entry.entryType === "BRAND_DEPOSIT");
      return {
        id: campaign.id,
        title: campaign.title,
        closedAt: campaign.closedAt,
        brand: campaign.brand,
        amountSantim,
        fundingMethod: campaign.walletTransactions.length > 0
          ? "CREDIT"
          : deposit?.jamiSessionId
            ? "JAMI"
            : "BANK",
      };
    }).filter((campaign) => campaign.amountSantim > 0),
    walletBalances: walletBalance.map((row) => ({
      brandId: row.brandId,
      balanceSantim: Math.max(0, row._sum.amountSantim ?? 0),
    })),
  });
}
