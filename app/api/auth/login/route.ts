import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { signSession, sessionCookieOptions } from "@/lib/auth/session";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { getBrandSetupDestination } from "@/lib/auth/brand-setup";
import { getCreatorSetupDestination } from "@/lib/auth/creator-setup";

const schema = z.object({
  email: z.string().email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    if (await isRateLimited(`login:${ip}`, 5)) return NextResponse.json({ error: "Too many login attempts. Try again later." }, { status: 429 });

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid email or password." }, { status: 400 });

    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (!user || !user.passwordHash || user.isBanned) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });

    const isAdmin = user.role === "ADMIN";
    const twoFactorRequired = isAdmin && process.env.NODE_ENV === "production";
    const twoFactorVerified = isAdmin && !twoFactorRequired;
    const token = await signSession({ userId: user.id, role: user.role, twoFactorVerified });
    const response = NextResponse.json({
      user: {
        id: user.id,
        role: user.role,
        twoFactorRequired,
        brandSetupDestination: getBrandSetupDestination(user),
        creatorSetupDestination: getCreatorSetupDestination(user),
      },
    });
    response.cookies.set({ ...sessionCookieOptions(), value: token });
    return response;
  } catch (error) {
    console.error("Login route error:", error);
    return NextResponse.json({ error: "Unable to sign in right now. Please try again." }, { status: 500 });
  }
}
