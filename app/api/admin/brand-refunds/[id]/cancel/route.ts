import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/http";
import { cancelBrandRefundRequest } from "@/lib/brand/refunds";
import { notifyBrandRefundCancelled } from "@/lib/telegram/notify";

const cancelSchema = z.object({
  adminNote: z.string().trim().min(3).max(300),
}).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const parsed = cancelSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid cancellation note." }, { status: 400 });
  }

  try {
    const { id } = await context.params;
    const cancelled = await cancelBrandRefundRequest({
      refundRequestId: id,
      adminId: auth.session.userId,
      adminNote: parsed.data.adminNote,
    });
    if (!cancelled) {
      return NextResponse.json({ error: "Refund request not found or already processed." }, { status: 404 });
    }
    await Promise.allSettled([
      notifyBrandRefundCancelled({
        brandId: cancelled.brandId,
        amountSantim: cancelled.netSantim,
        adminNote: parsed.data.adminNote,
      }),
    ]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to cancel refund request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}