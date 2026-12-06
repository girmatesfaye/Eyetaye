// Brand wallet balance and transaction history API endpoint.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBrandApi } from "@/lib/brand/http";
import { getBrandIdForUser, getBrandWalletBalance } from "@/lib/brand/refunds";

export async function GET() {
  try {
    const auth = await requireBrandApi();
    if (auth.response) return auth.response;
    const brandId = await getBrandIdForUser(auth.session.userId);
    if (!brandId) {
      return NextResponse.json({ error: "No brand workspace found" }, { status: 403 });
    }
    const [balanceSantim, transactions] = await Promise.all([
      getBrandWalletBalance(brandId),
      prisma.brandWalletTransaction.findMany({
        where: { brandId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          campaignId: true,
          type: true,
          amountSantim: true,
          note: true,
          createdAt: true,
        },
      }),
    ]);

    return NextResponse.json({ balanceSantim, transactions });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
