import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isRateLimited } from "@/lib/auth/rate-limit";
import {
  createPasswordResetToken,
  getPasswordResetUrl,
} from "@/lib/auth/password-reset";
import { sendPasswordResetEmail } from "@/lib/email/mailer";

const schema = z.object({
  email: z.string().email().transform((value) => value.trim().toLowerCase()),
});

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    if (await isRateLimited(`forgot-password:${ip}`, 5)) {
      return NextResponse.json(
        { error: "Too many reset requests. Please try again later." },
        { status: 429 },
      );
    }

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, email: true, isBanned: true },
    });

    let devResetUrl: string | undefined;

    if (user && user.email && !user.isBanned) {
      const { rawToken, tokenHash, expiresAt } = createPasswordResetToken();
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      const resetUrl = getPasswordResetUrl(rawToken);
      await sendPasswordResetEmail(user.email, resetUrl);
      if (process.env.NODE_ENV === "development") {
        devResetUrl = resetUrl;
      }
    }

    // Always return 200 to prevent email enumeration.
    return NextResponse.json({
      ok: true,
      ...(devResetUrl ? { resetUrl: devResetUrl } : {}),
    });
  } catch (error) {
    console.error("Forgot password route error:", error);
    return NextResponse.json(
      { error: "Unable to process password reset right now. Please try again." },
      { status: 500 },
    );
  }
}

