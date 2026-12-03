// JamiDev REST API client for brand checkout sessions, status polling, and webhook HMAC verification.
import crypto from "node:crypto";

const JAMI_API_BASE = "https://jami.bio/api/jamidev";

export interface JamiCheckoutSessionInput {
  amountSantim: number;
  description: string;
  successUrl: string;
  metadata: Record<string, string | number | boolean>;
  customerEmail?: string;
}

export interface JamiCheckoutSessionResult {
  sessionId: string;
  checkoutUrl: string | null;
  mode: "redirect" | "direct";
}

export interface JamiCheckoutStatusResult {
  sessionId: string;
  status: "open" | "completed" | "expired";
  expiresAt: string;
  amount: number | null;
  currency: "ETB";
  orderId: string | null;
  orderStatus: "pending" | "paid" | "failed" | null;
}

// Returns true when the configured JAMI_TOKEN is a production live token.
export function isJamiLiveToken(token: string): boolean {
  return token.startsWith("jamidev_live_");
}

// Creates a JamiDev custom-amount checkout session in integer santim for a brand campaign.
export async function createJamiCheckoutSession(
  input: JamiCheckoutSessionInput,
): Promise<JamiCheckoutSessionResult> {
  const token = process.env.JAMI_TOKEN?.trim();
  if (!token) {
    throw new Error("JAMI_TOKEN is not configured.");
  }

  const body: Record<string, unknown> = {
    amount: input.amountSantim,
    description: input.description.slice(0, 120),
    successUrl: input.successUrl,
    metadata: input.metadata,
  };

  if (input.customerEmail) {
    body.customer = { email: input.customerEmail };
  }

  const response = await fetch(`${JAMI_API_BASE}/checkout`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `JamiDev checkout failed (${response.status}): ${errorBody.slice(0, 200)}`,
    );
  }

  return (await response.json()) as JamiCheckoutSessionResult;
}

// Fetches the current status of a JamiDev checkout session (no auth token required per JamiDev spec).
export async function getJamiCheckoutStatus(
  sessionId: string,
): Promise<JamiCheckoutStatusResult> {
  const response = await fetch(
    `${JAMI_API_BASE}/checkout/${encodeURIComponent(sessionId)}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(`JamiDev status check failed (${response.status}).`);
  }

  return (await response.json()) as JamiCheckoutStatusResult;
}

// Verifies the X-JamiDev-Signature header (t=...,v1=...) against the raw request body using HMAC-SHA256.
export function verifyJamiWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): boolean {
  if (!signatureHeader || !secret) {
    return false;
  }

  const parts = signatureHeader.split(",").map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith("t="));
  const signaturePart = parts.find((p) => p.startsWith("v1="));

  if (!timestampPart || !signaturePart) {
    return false;
  }

  const timestamp = timestampPart.slice(2);
  const receivedSig = signaturePart.slice(3);
  if (!timestamp || !receivedSig) {
    return false;
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const computedSig = crypto
    .createHmac("sha256", secret)
    .update(signedPayload, "utf8")
    .digest("hex");

  const bufferReceived = Buffer.from(receivedSig, "hex");
  const bufferComputed = Buffer.from(computedSig, "hex");

  if (
    bufferReceived.length === 0 ||
    bufferReceived.length !== bufferComputed.length
  ) {
    return false;
  }

  return crypto.timingSafeEqual(bufferReceived, bufferComputed);
}

