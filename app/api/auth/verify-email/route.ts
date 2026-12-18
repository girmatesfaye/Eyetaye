import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashEmailVerificationToken } from "@/lib/auth/email-verification";
import { getBrandSetupDestination } from "@/lib/auth/brand-setup";
import { getCreatorSetupDestination } from "@/lib/auth/creator-setup";

const schema = z.object({ token: z.string().trim().min(32).max(128) });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid verification link." }, { status: 400 });

  const tokenHash = hashEmailVerificationToken(parsed.data.token);
  const record = await prisma.emailVerificationToken.findUnique({ where: { tokenHash } });
  if (!record) return NextResponse.json({ error: "This verification link is invalid or has already been used." }, { status: 400 });
  if (record.expiresAt <= new Date()) {
    await prisma.emailVerificationToken.delete({ where: { id: record.id } });
    return NextResponse.json({ error: "This verification link has expired. Request a new one." }, { status: 410 });
  }

  const [user] = await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
      select: { role: true, name: true, onboardingCompletedAt: true },
    }),
    prisma.emailVerificationToken.deleteMany({ where: { userId: record.userId } }),
  ]);

  const next =
    user.role === "BRAND"
      ? getBrandSetupDestination(user) ?? "/brand"
      : getCreatorSetupDestination(user) ?? "/discover";

  return NextResponse.json({
    ok: true,
    message: "Your email has been verified.",
    next,
  });
}
