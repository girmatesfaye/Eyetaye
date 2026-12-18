// Brand API endpoint to create a JamiDev checkout session for an unfunded draft campaign.
import { CampaignFundingMode, CampaignStatus, LedgerEntryType } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireBrandApi } from "@/lib/brand/http";
import { createJamiCheckoutSession } from "@/lib/payments/jami";
import { prisma } from "@/lib/prisma";
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";

// Creates a JamiDev hosted checkout URL when JAMI_BRAND_CHECKOUT_ENABLED is "1" and rights are confirmed.
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const enabled = await isFeatureEnabled(SYSCODES.JAMI_BRAND_CHECKOUT_ENABLED);
  if (!enabled) {
    return NextResponse.json(
      { error: "Online checkout is currently disabled." },
      { status: 403 },
    );
  }

  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  const { id } = await context.params;
  const campaign = await prisma.campaign.findFirst({
    where: {
      id,
      brand: {
        memberships: {
          some: { userId: auth.session.userId },
        },
      },
    },
    select: {
      id: true,
      brandId: true,
      title: true,
      fundingMode: true,
      status: true,
      reviewStatus: true,
      rightsConfirmedAt: true,
      budgetSantim: true,
      depositRefCode: true,
      endsAt: true,
    },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  if (campaign.fundingMode === CampaignFundingMode.UNFUNDED) {
    return NextResponse.json(
      { error: "Community (Unfunded) campaigns do not require payment checkout." },
      { status: 400 },
    );
  }

  if (campaign.status !== CampaignStatus.DRAFT) {
    return NextResponse.json(
      { error: "Only draft campaigns can be funded." },
      { status: 409 },
    );
  }

  if (!campaign.rightsConfirmedAt) {
    return NextResponse.json(
      { error: "Confirm content rights and ownership before paying online." },
      { status: 400 },
    );
  }

  if (campaign.endsAt <= new Date()) {
    return NextResponse.json(
      { error: "Campaign end date must be in the future." },
      { status: 400 },
    );
  }

  const ledgerEntries = await prisma.ledgerEntry.findMany({
    where: {
      campaignId: campaign.id,
      entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] },
    },
    select: { entryType: true, amountSantim: true },
  });
  let fundedSantim = 0;
  for (const entry of ledgerEntries) {
    if (entry.entryType === LedgerEntryType.BRAND_DEPOSIT && entry.amountSantim > 0) {
      fundedSantim += entry.amountSantim;
    } else if (entry.entryType === LedgerEntryType.BRAND_CREDIT && entry.amountSantim < 0) {
      fundedSantim += Math.abs(entry.amountSantim);
    }
  }
  const remainingSantim = Math.max(0, campaign.budgetSantim - fundedSantim);
  if (remainingSantim <= 0) {
    return NextResponse.json(
      { error: "Campaign is already funded." },
      { status: 409 },
    );
  }

  // Fetches the brand user's email for the optional JamiDev checkout receipt field.
  const brandUser = await prisma.user.findUnique({
    where: { id: auth.session.userId },
    select: { email: true },
  });

  const appUrl =
    process.env.APP_URL?.replace(/\/+$/, "") || new URL(request.url).origin;
  const successUrl = `${appUrl}/brand/campaigns/${campaign.id}?checkout_session={CHECKOUT_ID}`;

  try {
    const checkout = await createJamiCheckoutSession({
      amountSantim: remainingSantim,
      description: `Eyetaye: ${campaign.title}`.slice(0, 120),
      successUrl,
      metadata: {
        campaignId: campaign.id,
        brandId: campaign.brandId,
        depositRefCode: campaign.depositRefCode,
      },
      customerEmail: brandUser?.email ?? undefined,
    });

    if (!checkout.checkoutUrl) {
      return NextResponse.json(
        { error: "JamiDev did not return a checkout URL." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      sessionId: checkout.sessionId,
      checkoutUrl: checkout.checkoutUrl,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to start checkout.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

