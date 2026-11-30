import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/server";
import { signSession, sessionCookieOptions } from "@/lib/auth/session";
import { verifyAdminTotp } from "@/lib/auth/totp";
import { isRateLimited } from "@/lib/auth/rate-limit";

const schema = z.object({ code: z.string().regex(/^\d{6}$/) });

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    if (await isRateLimited(`admin-2fa:${session.userId}`, 5)) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid code." }, { status: 400 });

    const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { totpSecretEnc: true, totpEnabled: true, role: true } });
    if (!user || user.role !== "ADMIN" || !user.totpEnabled || !user.totpSecretEnc) return NextResponse.json({ error: "TOTP is not configured." }, { status: 400 });
    if (!verifyAdminTotp(user.totpSecretEnc, parsed.data.code)) return NextResponse.json({ error: "Invalid code." }, { status: 401 });

    const token = await signSession({ userId: session.userId, role: "ADMIN", twoFactorVerified: true });
    const response = NextResponse.json({ ok: true });
    response.cookies.set({ ...sessionCookieOptions(), value: token });
    return response;
  } catch (error) {
    console.error("Admin 2FA route error:", error);
    return NextResponse.json({ error: "Unable to verify code right now. Please try again." }, { status: 500 });
  }
}
