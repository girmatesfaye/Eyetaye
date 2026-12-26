// JamiDev webhook receiver for idempotent BRAND_DEPOSIT recording and automatic campaign publishing.
import { NextResponse } from "next/server";
import { isJamiLiveToken, verifyJamiWebhookSignature } from "@/lib/payments/jami";
import { settleJamiCampaignOrder } from "@/lib/payments/jami-settlement";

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

  const outcome = await settleJamiCampaignOrder({
    campaignId,
    orderId,
    sessionId,
    amountSantim: typeof data?.amount === "number" ? data.amount : null,
  });

  if (outcome.notFound) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  if (outcome.unfundedIgnored) {
    return NextResponse.json({ received: true, ignored: "unfunded_campaign" });
  }
  if (outcome.amountMismatch) {
    return NextResponse.json(
      { error: "Paid amount does not match campaign budget." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    received: true,
    duplicate: outcome.duplicate,
    published: Boolean(outcome.publishedCampaignId),
  });
}

