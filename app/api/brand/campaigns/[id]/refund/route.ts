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
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";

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

    const [leftoverSantim, detectedMethod, jamiEnabled, refundRequest, walletTx] =
      await Promise.all([
        getCampaignLeftoverSantim(campaignId),
        getCampaignFundingMethod(campaignId),
        isFeatureEnabled(SYSCODES.JAMI_BRAND_CHECKOUT_ENABLED),
        prisma.brandRefundRequest.findUnique({ where: { campaignId } }),
        prisma.brandWalletTransaction.findFirst({
          where: {
            campaignId,
            type: { in: ["CREDIT_FROM_CAMPAIGN", "AUTO_CREDIT_14D"] },
          },
        }),
      ]);

    const effectiveMethod =
      detectedMethod === "JAMI" && jamiEnabled ? "JAMI" : detectedMethod;
    const breakdown = calculateRefundBreakdown(leftoverSantim, effectiveMethod);

    return NextResponse.json({
      campaignStatus: campaign.status,
      fundingMethod: effectiveMethod,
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

    return NextResponse.json({ refundRequest }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
