import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_SIGNATURE_BYTES = 15;
const TOKEN_SIGNATURE_LENGTH = 20;
const TOKEN_EXPIRY_LENGTH = 7;
const TOKEN_LIFETIME_SECONDS = 15 * 60;

function getSigningKey(): Buffer {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters.");
  return Buffer.from(secret, "utf8");
}

function signPayload(payload: string): string {
  return createHmac("sha256", getSigningKey())
    .update(payload)
    .digest()
    .subarray(0, TOKEN_SIGNATURE_BYTES)
    .toString("base64url");
}

export function createTelegramLinkToken(userId: string, now = Date.now()): string {
  const encodedUserId = Buffer.from(userId, "utf8").toString("base64url");
  const expiresAt = Math.floor(now / 1000) + TOKEN_LIFETIME_SECONDS;
  const expiry = expiresAt.toString(36).padStart(TOKEN_EXPIRY_LENGTH, "0");
  const payload = `${encodedUserId}_${expiry}`;
  const token = `${payload}_${signPayload(payload)}`;

  if (token.length > 64) throw new Error("Creator identifier is too long for a Telegram link token.");
  return token;
}

export function verifyTelegramLinkToken(token: string, now = Date.now()): string | null {
  if (token.length > 64 || !/^[A-Za-z0-9_-]+$/.test(token)) return null;

  const signatureStart = token.length - TOKEN_SIGNATURE_LENGTH - 1;
  if (signatureStart <= 0 || token[signatureStart] !== "_") return null;

  const payload = token.slice(0, signatureStart);
  const signature = token.slice(signatureStart + 1);
  const expirySeparator = payload.lastIndexOf("_");
  if (expirySeparator <= 0) return null;

  const encodedUserId = payload.slice(0, expirySeparator);
  const expiry = payload.slice(expirySeparator + 1);
  if (!new RegExp(`^[0-9a-z]{${TOKEN_EXPIRY_LENGTH}}$`, "i").test(expiry)) return null;

  const expected = Buffer.from(signPayload(payload), "base64url");
  const received = Buffer.from(signature, "base64url");
  if (
    received.length !== expected.length ||
    received.toString("base64url") !== signature ||
    !timingSafeEqual(received, expected)
  ) return null;

  const expiresAt = Number.parseInt(expiry, 36);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(now / 1000)) return null;

  const userId = Buffer.from(encodedUserId, "base64url").toString("utf8");
  if (!userId || Buffer.from(userId, "utf8").toString("base64url") !== encodedUserId) return null;
  return userId;
}