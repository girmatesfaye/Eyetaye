// Admin API endpoint to mark a pending brand cash refund request as manually paid.

import { NextResponse } from "next/server";
import { z } from "zod";
import { BrandRefundStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin/http";
import { notifyBrandRefundPaid } from "@/lib/telegram/notify";

const markPaidSchema = z
  .object({
    providerRef: z.string().trim().min(2).max(120),
    adminNote: z.string().trim().max(300).optional(),
  })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const body = markPaidSchema.parse(await request.json());

    const paid = await prisma.$transaction(async (tx) => {
      const requestRow = await tx.brandRefundRequest.findFirst({
        where: { id, status: BrandRefundStatus.PENDING },
        select: {
          id: true,
          brandId: true,
          campaignId: true,
          grossSantim: true,
          feeSantim: true,
          netSantim: true,
        },
      });
      if (!requestRow) return null;

      const updated = await tx.brandRefundRequest.updateMany({
        where: { id, status: BrandRefundStatus.PENDING },
        data: {
          status: BrandRefundStatus.PAID,
          providerRef: body.providerRef,
          adminNote: body.adminNote,
          processedById: auth.session.userId,
          processedAt: new Date(),
        },
      });
      if (updated.count !== 1) return null;

      await tx.ledgerEntry.create({
        data: {
          brandId: requestRow.brandId,
          brandRefundRequestId: requestRow.id,
          actorId: auth.session.userId,
          campaignId: requestRow.campaignId,
          entryType: "BRAND_WITHDRAWAL",
          amountSantim: -requestRow.netSantim,
          note: `Manual bank refund paid; gross ${requestRow.grossSantim} santim, fee ${requestRow.feeSantim} santim, reference ${body.providerRef}.`,
        },
      });
      return requestRow;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (!paid) {
      return NextResponse.json(
        { error: "Refund request not found or already processed" },
        { status: 404 },
      );
    }

    await Promise.allSettled([
      notifyBrandRefundPaid({
        brandId: paid.brandId,
        netSantim: paid.netSantim,
        providerRef: body.providerRef,
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
