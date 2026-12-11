// Telegram Login Widget authentication endpoint for creators with HMAC verification and referral attribution.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { signSession, sessionCookieOptions } from "@/lib/auth/session";
import { verifyTelegramLogin, type TelegramLoginPayload } from "@/lib/auth/telegram-login";
import { REFERRAL_COOKIE_NAME, resolveReferrerUserId } from "@/lib/referrals";
import { getCreatorSetupDestination } from "@/lib/auth/creator-setup";

const schema = z.object({
  id: z.union([z.string(), z.number()]).transform((value) => String(value)),
  first_name: z.string().max(100),
  last_name: z.string().max(100).optional(),
  username: z.string().max(100).optional(),
  photo_url: z.string().url().optional(),
  auth_date: z.union([z.string(), z.number()]).transform((value) => String(value)),
  hash: z.string().regex(/^[a-f0-9]{64}$/i),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid Telegram login payload." }, { status: 400 });

  const payload = parsed.data as TelegramLoginPayload;
  if (!verifyTelegramLogin(payload)) return NextResponse.json({ error: "Telegram login verification failed." }, { status: 401 });

  const existing = await prisma.user.findFirst({ where: { telegramChatId: payload.id } });
  // Reject suspended accounts or non-creator roles before creating a session.
  if (existing?.isBanned) return NextResponse.json({ error: "Your account has been suspended." }, { status: 403 });
  if (existing && existing.role !== "CREATOR") return NextResponse.json({ error: "Telegram login is only available for creators." }, { status: 403 });

  let user = existing;
  if (!user) {
    const cookieStore = await cookies();
    const referredByUserId = await resolveReferrerUserId(cookieStore.get(REFERRAL_COOKIE_NAME)?.value);
    user = await prisma.user.create({
      data: {
        role: "CREATOR",
        telegramChatId: payload.id,
        telegramUsername: payload.username,
        ...(referredByUserId ? { referredByUserId } : {}),
      },
    });
  }

  const token = await signSession({ userId: user.id, role: "CREATOR", twoFactorVerified: false });
  const response = NextResponse.json({
    user: { id: user.id, role: user.role },
    next: getCreatorSetupDestination(user) ?? "/discover",
  });
  response.cookies.set({ ...sessionCookieOptions(), value: token });
  return response;
}
