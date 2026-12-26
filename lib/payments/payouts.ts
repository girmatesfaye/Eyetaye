// Automated creator payout dispatcher supporting Jami, Chapa, and Telebirr Direct APIs.
import crypto from "node:crypto";
import type { PayoutGateway, PayoutProvider } from "@prisma/client";

export interface InitiatePayoutInput {
  withdrawalId: string;
  idempotencyKey: string;
  provider: PayoutProvider;
  accountName: string;
  accountNumber: string;
  bankCode: string | null;
  amountSantim: number;
  narration: string;
}

export interface InitiatePayoutResult {
  gateway: PayoutGateway;
  status: "PROCESSING" | "PAID";
  providerRef: string | null;
}

export class PayoutProviderNotConfiguredError extends Error {
  constructor(message = "Automated creator payouts are not configured yet.") {
    super(message);
    this.name = "PayoutProviderNotConfiguredError";
  }
}

export class PayoutProviderError extends Error {
  readonly isDefinitive: boolean;

  constructor(message: string, isDefinitive = true) {
    super(message);
    this.name = "PayoutProviderError";
    this.isDefinitive = isDefinitive;
  }
}

/**
 * Resolves the active automated payout gateway from environment configuration.
 * Returns null when no payout provider credentials are configured.
 */
export function getActivePayoutGateway(): PayoutGateway | null {
  const preferred = process.env.PAYOUT_GATEWAY?.trim().toUpperCase();

  const hasJamiPayout = Boolean(
    process.env.JAMI_PAYOUT_URL?.trim() && process.env.JAMI_TOKEN?.trim(),
  );
  const hasChapa = Boolean(process.env.CHAPA_SECRET_KEY?.trim());
  const hasTelebirr = Boolean(
    process.env.TELEBIRR_PAYOUT_URL?.trim() &&
      process.env.TELEBIRR_API_KEY?.trim(),
  );

  if (preferred === "JAMI" && hasJamiPayout) return "JAMI";
  if (preferred === "CHAPA" && hasChapa) return "CHAPA";
  if (preferred === "TELEBIRR_DIRECT" && hasTelebirr) return "TELEBIRR_DIRECT";

  if (hasJamiPayout) return "JAMI";
  if (hasChapa) return "CHAPA";
  if (hasTelebirr) return "TELEBIRR_DIRECT";
  return null;
}

export function isPayoutGatewayConfigured(): boolean {
  return getActivePayoutGateway() !== null;
}

function formatSantimForGateway(santim: number): string {
  const whole = Math.floor(santim / 100);
  const frac = String(santim % 100).padStart(2, "0");
  return `${whole}.${frac}`;
}

function resolveChapaBankCode(provider: PayoutProvider, bankCode: string | null): string {
  if (provider === "TELEBIRR") return "855";
  if (provider === "MPESA") return bankCode?.trim() || "128";
  if (!bankCode?.trim()) {
    throw new PayoutProviderError("Bank code is required for bank transfers.");
  }
  return bankCode.trim();
}

async function dispatchJamiPayout(
  input: InitiatePayoutInput,
): Promise<InitiatePayoutResult> {
  const url = process.env.JAMI_PAYOUT_URL?.trim();
  const token = process.env.JAMI_TOKEN?.trim();
  if (!url || !token) throw new PayoutProviderNotConfiguredError();

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.idempotencyKey,
    },
    body: JSON.stringify({
      reference: input.idempotencyKey,
      amount: input.amountSantim,
      currency: "ETB",
      provider: input.provider,
      accountName: input.accountName,
      accountNumber: input.accountNumber,
      bankCode: input.bankCode,
      description: input.narration.slice(0, 120),
      metadata: { withdrawalId: input.withdrawalId },
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new PayoutProviderError(
      `Jami payout failed (${response.status}): ${body.slice(0, 180)}`,
      response.status >= 400 && response.status < 500,
    );
  }

  const data = (await response.json()) as {
    reference?: string;
    id?: string;
    status?: string;
  };
  const paid = data.status?.toLowerCase() === "paid" || data.status?.toLowerCase() === "completed";
  return {
    gateway: "JAMI",
    status: paid ? "PAID" : "PROCESSING",
    providerRef: data.reference ?? data.id ?? null,
  };
}

async function dispatchChapaPayout(
  input: InitiatePayoutInput,
): Promise<InitiatePayoutResult> {
  const secretKey = process.env.CHAPA_SECRET_KEY?.trim();
  if (!secretKey) throw new PayoutProviderNotConfiguredError();

  const baseUrl = (process.env.CHAPA_API_BASE?.trim() || "https://api.chapa.co").replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/v1/transfers`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      account_name: input.accountName,
      account_number: input.accountNumber,
      amount: formatSantimForGateway(input.amountSantim),
      currency: "ETB",
      reference: input.idempotencyKey,
      bank_code: resolveChapaBankCode(input.provider, input.bankCode),
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new PayoutProviderError(
      `Chapa transfer failed (${response.status}): ${body.slice(0, 180)}`,
      response.status >= 400 && response.status < 500,
    );
  }

  const data = (await response.json()) as {
    status?: string;
    message?: string;
    data?: string | { reference?: string };
  };
  if (data.status && data.status.toLowerCase() !== "success") {
    throw new PayoutProviderError(data.message ?? "Chapa transfer was rejected.");
  }

  const providerRef =
    typeof data.data === "string"
      ? data.data
      : data.data?.reference ?? input.idempotencyKey;

  return {
    gateway: "CHAPA",
    status: "PROCESSING",
    providerRef,
  };
}

async function dispatchTelebirrPayout(
  input: InitiatePayoutInput,
): Promise<InitiatePayoutResult> {
  const url = process.env.TELEBIRR_PAYOUT_URL?.trim();
  const apiKey = process.env.TELEBIRR_API_KEY?.trim();
  if (!url || !apiKey) throw new PayoutProviderNotConfiguredError();

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.idempotencyKey,
    },
    body: JSON.stringify({
      reference: input.idempotencyKey,
      amount: formatSantimForGateway(input.amountSantim),
      currency: "ETB",
      receiverName: input.accountName,
      receiverPhone: input.accountNumber,
      narration: input.narration.slice(0, 120),
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new PayoutProviderError(
      `Telebirr payout failed (${response.status}): ${body.slice(0, 180)}`,
      response.status >= 400 && response.status < 500,
    );
  }

  const data = (await response.json()) as {
    reference?: string;
    transactionId?: string;
    status?: string;
  };
  const paid = data.status?.toLowerCase() === "paid" || data.status?.toLowerCase() === "success";
  return {
    gateway: "TELEBIRR_DIRECT",
    status: paid ? "PAID" : "PROCESSING",
    providerRef: data.transactionId ?? data.reference ?? null,
  };
}

export async function initiateCreatorPayout(
  input: InitiatePayoutInput,
  gatewayOverride?: PayoutGateway,
): Promise<InitiatePayoutResult> {
  const gateway = gatewayOverride ?? getActivePayoutGateway();
  if (!gateway) {
    throw new PayoutProviderNotConfiguredError();
  }

  if (gateway === "JAMI") return dispatchJamiPayout(input);
  if (gateway === "CHAPA") return dispatchChapaPayout(input);
  return dispatchTelebirrPayout(input);
}

/**
 * Verifies an HMAC-SHA256 webhook signature over the raw body using timing-safe comparison.
 */
export function verifyPayoutWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): boolean {
  if (!signatureHeader || !secret) return false;
  const cleaned = signatureHeader.trim().replace(/^sha256=/i, "");
  if (!cleaned) return false;

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const received = Buffer.from(cleaned, "hex");
  const expected = Buffer.from(expectedHex, "hex");
  if (received.length === 0 || received.length !== expected.length) return false;
  return crypto.timingSafeEqual(received, expected);
}

