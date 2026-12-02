// Rate-limited endpoint to resend an email verification link for the signed-in user.
import { NextResponse } from "next/server";
import {
  createEmailVerificationToken,
  getEmailVerificationUrl,
} from "@/lib/auth/email-verification";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { getSession } from "@/lib/auth/server";
import { sendVerificationEmail } from "@/lib/email/mailer";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (await isRateLimited(`resend-verification:${session.userId}`, 3)) {
    return NextResponse.json(
      { error: "Too many verification email requests. Try again later." },
      { status: 429 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, emailVerifiedAt: true },
  });

  if (!user || !user.email) {
    return NextResponse.json(
      { error: "No email address is associated with this account." },
      { status: 400 },
    );
  }

  if (user.emailVerifiedAt) {
    return NextResponse.json({ alreadyVerified: true, emailSent: false });
  }

  const verification = createEmailVerificationToken();
  await prisma.$transaction([
    prisma.emailVerificationToken.deleteMany({
      where: { userId: user.id },
    }),
    prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: verification.tokenHash,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  const verificationUrl = getEmailVerificationUrl(verification.rawToken);
  const emailResult = await sendVerificationEmail(user.email, verificationUrl);

  return NextResponse.json({
    alreadyVerified: false,
    emailSent: emailResult.sent,
    ...(process.env.NODE_ENV === "development" ? { verificationUrl } : {}),
  });
}

