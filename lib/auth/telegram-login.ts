import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export interface TelegramLoginPayload {
  id: string;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: string;
  hash: string;
}

export function verifyTelegramLogin(payload: TelegramLoginPayload): boolean {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return false;

  const authDate = Number(payload.auth_date);
  if (!Number.isFinite(authDate) || Math.abs(Date.now() / 1000 - authDate) > 300) return false;

  const dataCheckString = Object.entries(payload)
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secret = createHash("sha256").update(token).digest();
  const digest = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  const supplied = Buffer.from(payload.hash, "hex");
  const calculated = Buffer.from(digest, "hex");

  return supplied.length === calculated.length && timingSafeEqual(supplied, calculated);
}
