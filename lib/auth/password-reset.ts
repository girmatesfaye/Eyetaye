// Helpers for generating, hashing, and building URLs for password reset tokens.
import { createHash, randomBytes } from "node:crypto";

export const PASSWORD_RESET_TTL_MS = 1000 * 60 * 60; // 1 hour

export function createPasswordResetToken() {
  const rawToken = randomBytes(32).toString("hex");
  return {
    rawToken,
    tokenHash: hashPasswordResetToken(rawToken),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
  };
}

export function hashPasswordResetToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function getPasswordResetUrl(rawToken: string) {
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
}

