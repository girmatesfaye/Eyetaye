import { NextResponse } from "next/server";
import { z } from "zod";
import { isEmailVerificationEnforced } from "@/lib/auth/email-verification";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { getSession } from "@/lib/auth/server";
import {
  createBrandWalletWithdrawalRequest,
  getBrandIdForUser,
} from "@/lib/brand/refunds";
import { prisma } from "@/lib/prisma";
import {
  notifyAdminBrandRefundRequested,
  notifyBrandRefundRequested,
} from "@/lib/telegram/notify";

const withdrawalSchema = z.object({
  amountSantim: z.number().int().positive(),
  bankName: z.string().trim().min(2).max(80),
  accountNumber: z.string().trim().min(4).max(40),
  accountHolderName: z.string().trim().min(2).max(100),
}).strict();

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "BRAND") {
    return NextResponse.json({ error: "Brand access required." }, { status: 403 });
  }
  if (await isRateLimited(`brand-withdraw:${session.userId}`, 3)) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  const parsed = withdrawalSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid withdrawal request." },
      { status: 400 },
    );
  }

  try {
    const brandId = await getBrandIdForUser(session.userId);
    if (!brandId) {
      return NextResponse.json({ error: "Brand workspace not found." }, { status: 403 });
    }
    if (isEmailVerificationEnforced()) {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { email: true, emailVerifiedAt: true },
      });
      if (user?.email && !user.emailVerifiedAt) {
        return NextResponse.json({ error: "Verify your email before requesting a withdrawal." }, { status: 403 });
      }
    }

    const refundRequest = await createBrandWalletWithdrawalRequest({
      brandId,
      actorId: session.userId,
      ...parsed.data,
    });
    const brand = await prisma.brand.findUnique({ where: { id: brandId }, select: { name: true } });
    await Promise.allSettled([
      notifyAdminBrandRefundRequested({
        brandName: brand?.name ?? "Brand",
        campaignTitle: null,
        fundingMethod: refundRequest.fundingMethod,
        grossSantim: refundRequest.grossSantim,
        feeSantim: refundRequest.feeSantim,
        netSantim: refundRequest.netSantim,
      }),
      notifyBrandRefundRequested({ brandId, netSantim: refundRequest.netSantim }),
    ]);

    return NextResponse.json({ refundRequest }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to request withdrawal.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}