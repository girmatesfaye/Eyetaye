// JamiDev webhook receiver for idempotent BRAND_DEPOSIT recording and automatic campaign publishing.
import {
  BrandWalletTxType,
  CampaignFundingMode,
  CampaignReviewStatus,
  CampaignStatus,
  LedgerEntryType,
} from "@prisma/client";
import { NextResponse } from "next/server";
import { resolveCampaignFeeOnLockEvent } from "@/lib/campaigns/fee-lock";
import { isJamiLiveToken, verifyJamiWebhookSignature } from "@/lib/payments/jami";
import { prisma } from "@/lib/prisma";
import { getBrandServiceFeePercent } from "@/lib/system-settings";
import { enqueueTelegramCampaignBroadcast } from "@/lib/telegram/enqueue";

interface JamiWebhookEvent {
  type?: string;
  livemode?: boolean;
  data?: {
    orderId?: string;
    sessionId?: string;
    amount?: number;
    metadata?: Record<string, unknown>;
  };
}

// Verifies JamiDev HMAC signatures on raw request bytes and settles order.completed events idempotently.
export async function POST(request: Request) {
  const webhookSecret = process.env.JAMI_WEBHOOK_SECRET?.trim() ?? "";
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "JamiDev webhook secret is not configured." },
      { status: 500 },
    );
  }

  const rawBody = await request.text();
  const signatureHeader = request.headers.get("x-jamidev-signature");

  if (!verifyJamiWebhookSignature(rawBody, signatureHeader, webhookSecret)) {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 },
    );
  }

  let event: JamiWebhookEvent;
  try {
    event = JSON.parse(rawBody) as JamiWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const expectedLive = isJamiLiveToken(process.env.JAMI_TOKEN?.trim() ?? "");
  if (typeof event.livemode === "boolean" && event.livemode !== expectedLive) {
    return NextResponse.json({ received: true, ignored: "environment_mismatch" });
  }

  if (event.type !== "order.completed") {
    return NextResponse.json({ received: true });
  }

  const data = event.data;
  const orderId = typeof data?.orderId === "string" ? data.orderId : null;
  const sessionId = typeof data?.sessionId === "string" ? data.sessionId : null;
  const campaignId =
    typeof data?.metadata?.campaignId === "string"
      ? data.metadata.campaignId
      : null;

  if (!orderId || !campaignId) {
    return NextResponse.json(
      { error: "Missing orderId or campaignId metadata." },
      { status: 400 },
    );
  }

  const outcome = await prisma.$transaction(async (tx) => {
    const existingByOrder = await tx.ledgerEntry.findUnique({
      where: { jamiOrderId: orderId },
      select: { id: true },
    });
    if (existingByOrder) {
      return { duplicate: true, publishedCampaignId: null as string | null };
    }

    const campaign = await tx.campaign.findUnique({
      where: { id: campaignId },
      select: {
        id: true,
        brandId: true,
        fundingMode: true,
        status: true,
        reviewStatus: true,
        platformFeePercent: true,
        rightsConfirmedAt: true,
        budgetSantim: true,
        depositRefCode: true,
        endsAt: true,
      },
    });
    if (!campaign) {
      return { duplicate: false, notFound: true, publishedCampaignId: null as string | null };
    }

    if (campaign.fundingMode === CampaignFundingMode.UNFUNDED) {
      return {
        duplicate: false,
        unfundedIgnored: true,
        publishedCampaignId: null as string | null,
      };
    }

    if (
      typeof data?.amount === "number" &&
      data.amount < campaign.budgetSantim
    ) {
      return {
        duplicate: false,
        amountMismatch: true,
        publishedCampaignId: null as string | null,
      };
    }

    const paidSantim =
      typeof data?.amount === "number" ? data.amount : campaign.budgetSantim;
    const excessSantim = Math.max(0, paidSantim - campaign.budgetSantim);

    const existingByRef = await tx.ledgerEntry.findUnique({
      where: { depositRefCode: campaign.depositRefCode },
      select: { id: true },
    });
    if (existingByRef) {
      return { duplicate: true, publishedCampaignId: null as string | null };
    }

    await tx.ledgerEntry.create({
      data: {
        brandId: campaign.brandId,
        actorId: "SYSTEM",
        campaignId: campaign.id,
        depositRefCode: campaign.depositRefCode,
        jamiSessionId: sessionId,
        jamiOrderId: orderId,
        entryType: LedgerEntryType.BRAND_DEPOSIT,
        amountSantim: campaign.budgetSantim,
        note: `JamiDev checkout order ${orderId}`,
      },
    });

    // If the brand paid more than the campaign budget, credit the excess to Brand Wallet.
    if (excessSantim > 0) {
      await tx.brandWalletTransaction.create({
        data: {
          brandId: campaign.brandId,
          campaignId: campaign.id,
          type: BrandWalletTxType.CREDIT_FROM_CAMPAIGN,
          amountSantim: excessSantim,
          fundingMethod: "JAMI",
          note: `Excess JamiDev payment from order ${orderId} credited to Brand Wallet`,
        },
      });
      await tx.ledgerEntry.create({
        data: {
          brandId: campaign.brandId,
          actorId: "SYSTEM",
          campaignId: campaign.id,
          entryType: LedgerEntryType.BRAND_CREDIT,
          amountSantim: excessSantim,
          note: `Excess JamiDev payment from order ${orderId} credited to Brand Wallet`,
        },
      });
    }

    if (
      campaign.status === CampaignStatus.DRAFT &&
      campaign.reviewStatus === CampaignReviewStatus.DRAFT &&
      campaign.rightsConfirmedAt
    ) {
      const liveFeePercent = await getBrandServiceFeePercent();
      const feeDecision = resolveCampaignFeeOnLockEvent(
        {
          status: campaign.status,
          reviewStatus: campaign.reviewStatus,
          hasExistingFunding: true,
          currentFeePercent: campaign.platformFeePercent,
        },
        liveFeePercent,
      );
      await tx.campaign.update({
        where: { id: campaign.id },
        data: {
          reviewStatus: CampaignReviewStatus.SUBMITTED,
          reviewNote: null,
          ...(feeDecision.didLockNow
            ? { platformFeePercent: feeDecision.platformFeePercent }
            : {}),
        },
      });
      return { duplicate: false, publishedCampaignId: null as string | null };
    }

    if (
      campaign.status === CampaignStatus.DRAFT &&
      campaign.reviewStatus === CampaignReviewStatus.APPROVED &&
      campaign.rightsConfirmedAt &&
      campaign.endsAt > new Date()
    ) {
      const updated = await tx.campaign.updateMany({
        where: {
          id: campaign.id,
          status: CampaignStatus.DRAFT,
          reviewStatus: CampaignReviewStatus.APPROVED,
        },
        data: { status: CampaignStatus.LIVE },
      });

      return {
        duplicate: false,
        publishedCampaignId: updated.count === 1 ? campaign.id : null,
      };
    }

    return { duplicate: false, publishedCampaignId: null as string | null };
  });

  if ("notFound" in outcome && outcome.notFound) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  if ("unfundedIgnored" in outcome && outcome.unfundedIgnored) {
    return NextResponse.json({ received: true, ignored: "unfunded_campaign" });
  }
  if ("amountMismatch" in outcome && outcome.amountMismatch) {
    return NextResponse.json(
      { error: "Paid amount does not match campaign budget." },
      { status: 400 },
    );
  }

  if (outcome.publishedCampaignId) {
    try {
      await enqueueTelegramCampaignBroadcast(outcome.publishedCampaignId);
    } catch {
      // Deposit and LIVE transition are already committed; do not fail webhook delivery.
    }
  }

  return NextResponse.json({
    received: true,
    duplicate: outcome.duplicate,
    published: Boolean(outcome.publishedCampaignId),
  });
}

