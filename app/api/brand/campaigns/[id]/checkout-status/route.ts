// Brand API endpoint to poll a JamiDev checkout session status after returning from payment.
import { NextResponse } from "next/server";
import { requireBrandApi } from "@/lib/brand/http";
import { getJamiCheckoutStatus } from "@/lib/payments/jami";
import { prisma } from "@/lib/prisma";

// Returns the campaign's live status alongside the JamiDev checkout session state.
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  const { id } = await context.params;
  const sessionId = new URL(request.url).searchParams.get("sessionId")?.trim();
  if (!sessionId) {
    return NextResponse.json(
      { error: "sessionId query parameter is required." },
      { status: 400 },
    );
  }

  const campaign = await prisma.campaign.findFirst({
    where: {
      id,
      brand: {
        memberships: {
          some: { userId: auth.session.userId },
        },
      },
    },
    select: { id: true, status: true },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }

  try {
    const jamiStatus = await getJamiCheckoutStatus(sessionId);
    return NextResponse.json({
      campaignStatus: campaign.status,
      checkoutStatus: jamiStatus.status,
      orderStatus: jamiStatus.orderStatus,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to fetch checkout status." },
      { status: 502 },
    );
  }
}

