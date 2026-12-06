// Brand campaign leftover-budget refund status and manual bank refund request endpoint.

import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireBrandApi } from "@/lib/brand/http";
import {
  createBrandRefundRequest,
  getBrandIdForUser,
  getCampaignFundingMethod,
  getCampaignLeftoverSantim,
} from "@/lib/brand/refunds";
import { calculateRefundBreakdown } from "@/lib/brand/refunds-math";
import {
  notifyAdminBrandRefundRequested,
  notifyBrandRefundRequested,
} from "@/lib/telegram/notify";

const refundRequestSchema = z
  .object({
    bankName: z.string().trim().min(2).max(80),
    accountNumber: z.string().trim().min(4).max(40),
    accountHolderName: z.string().trim().min(2).max(100),
  })
  .strict();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireBrandApi();
    if (auth.response) return auth.response;
    const brandId = await getBrandIdForUser(auth.session.userId);
    if (!brandId) {
      return NextResponse.json({ error: "No brand workspace found" }, { status: 403 });
    }
    const { id: campaignId } = await context.params;

    const campaign = await prisma.campaign.findFirst({
      where: { id: campaignId, brandId },
      select: { id: true, status: true },
    });
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const [leftoverSantim, detectedMethod, refundRequest, walletTx] =
      await Promise.all([
        getCampaignLeftoverSantim(campaignId),
        getCampaignFundingMethod(campaignId),
        prisma.brandRefundRequest.findFirst({ where: { campaignId }, orderBy: { createdAt: "desc" } }),
        prisma.brandWalletTransaction.findFirst({
          where: {
            campaignId,
            type: { in: ["CREDIT_FROM_CAMPAIGN", "AUTO_CREDIT_14D"] },
          },
        }),
      ]);

    const breakdown = calculateRefundBreakdown(leftoverSantim, detectedMethod);

    return NextResponse.json({
      campaignStatus: campaign.status,
      fundingMethod: detectedMethod,
      breakdown,
      refundRequest,
      walletTransaction: walletTx,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireBrandApi();
    if (auth.response) return auth.response;
    const brandId = await getBrandIdForUser(auth.session.userId);
    if (!brandId) {
      return NextResponse.json({ error: "No brand workspace found" }, { status: 403 });
    }
    const { id: campaignId } = await context.params;
    const body = refundRequestSchema.parse(await request.json());

    const refundRequest = await createBrandRefundRequest({
      brandId,
      campaignId,
      actorId: auth.session.userId,
      ...body,
    });

    const [brand, campaign] = await Promise.all([
      prisma.brand.findUnique({ where: { id: brandId }, select: { name: true } }),
      prisma.campaign.findUnique({ where: { id: campaignId }, select: { title: true } }),
    ]);
    await Promise.allSettled([
      notifyAdminBrandRefundRequested({
        brandName: brand?.name ?? "Brand",
        campaignTitle: campaign?.title ?? null,
        fundingMethod: refundRequest.fundingMethod,
        grossSantim: refundRequest.grossSantim,
        feeSantim: refundRequest.feeSantim,
        netSantim: refundRequest.netSantim,
      }),
      notifyBrandRefundRequested({
        brandId,
        netSantim: refundRequest.netSantim,
      }),
    ]);

    return NextResponse.json({ refundRequest }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
