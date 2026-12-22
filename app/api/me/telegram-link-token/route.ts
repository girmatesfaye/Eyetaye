import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { createTelegramLinkToken } from "@/lib/auth/telegram-link";

export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!["CREATOR", "BRAND", "ADMIN"].includes(session.role)) {
    return NextResponse.json({ error: "Account access required." }, { status: 403 });
  }
  if (await isRateLimited(`telegram-link:${session.userId}`, 5)) {
    return NextResponse.json({ error: "Too many link attempts. Try again later." }, { status: 429 });
  }

  const configuredUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.replace(/^@/, "");
  if (!configuredUsername || !/^[A-Za-z0-9_]{5,32}$/.test(configuredUsername)) {
    return NextResponse.json({ error: "Telegram connection is not configured." }, { status: 503 });
  }

  const token = createTelegramLinkToken(session.userId);

  return NextResponse.json({ url: `https://t.me/${configuredUsername}?start=${encodeURIComponent(token)}` });
}
