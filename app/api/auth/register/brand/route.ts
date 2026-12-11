// Brand workspace owner registration endpoint with email verification token creation and dispatch.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { signSession, sessionCookieOptions } from "@/lib/auth/session";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { createEmailVerificationToken, getEmailVerificationUrl } from "@/lib/auth/email-verification";
import { sendVerificationEmail } from "@/lib/email/mailer";

const schema = z.object({
  email: z.string().email().max(254).transform((value) => value.trim().toLowerCase()),
  password: z.string().min(10).max(128),
});

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (await isRateLimited(`brand-register:${ip}`, 10)) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid registration details." }, { status: 400 });

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });

  const passwordHash = await hashPassword(parsed.data.password);
  const verification = createEmailVerificationToken();
  const user = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { email: parsed.data.email, passwordHash, role: "BRAND" } });
    await tx.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: verification.tokenHash,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    return user;
  });

  const verificationUrl = getEmailVerificationUrl(verification.rawToken);
  const emailResult = await sendVerificationEmail(parsed.data.email, verificationUrl);

  const token = await signSession({ userId: user.id, role: "BRAND", twoFactorVerified: false });
  const response = NextResponse.json({
    user: { id: user.id, role: user.role },
    verificationRequired: true,
    emailSent: emailResult.sent,
    ...(process.env.NODE_ENV === "development"
      ? { verificationUrl }
      : {}),
  });
  response.cookies.set({ ...sessionCookieOptions(), value: token });
  return response;
}
