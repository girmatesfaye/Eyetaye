// Admin API endpoint to mark a pending brand cash refund request as manually paid.

import { NextResponse } from "next/server";
import { z } from "zod";
import { BrandRefundStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin/http";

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

    const updated = await prisma.brandRefundRequest.updateMany({
      where: { id, status: BrandRefundStatus.PENDING },
      data: {
        status: BrandRefundStatus.PAID,
        providerRef: body.providerRef,
        adminNote: body.adminNote ?? null,
        processedById: auth.session.userId,
        processedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      return NextResponse.json(
        { error: "Refund request not found or already processed" },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
