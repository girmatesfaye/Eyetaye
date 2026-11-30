import { randomBytes, createHash } from "node:crypto";

export function createEmailVerificationToken() {
  const rawToken = randomBytes(32).toString("hex");
  return {
    rawToken,
    tokenHash: createHash("sha256").update(rawToken).digest("hex"),
  };
}

export function hashEmailVerificationToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function getEmailVerificationUrl(rawToken: string) {
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${appUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
}
