import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { sessionCookieOptions, signSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const roleSchema = z.object({
  role: z.enum(["CREATOR", "BRAND"]),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = roleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid role selection." }, { status: 400 });
    }

    const { role } = parsed.data;
    const user = await prisma.user.update({
      where: { id: session.userId },
      data: {
        role,
        ...(role === "CREATOR" ? { onboardingCompletedAt: new Date() } : {}),
      },
      select: { id: true, role: true },
    });

    const token = await signSession({
      userId: user.id,
      role: user.role,
      twoFactorVerified: session.twoFactorVerified,
    });

    const next = role === "BRAND" ? "/onboarding/name" : "/discover";
    const response = NextResponse.json({ ok: true, role: user.role, next });
    response.cookies.set({ ...sessionCookieOptions(), value: token });
    return response;
  } catch (error) {
    console.error("Onboarding role error:", error);
    const code = (error as { code?: string })?.code;
    return NextResponse.json(
      { error: code ? `Unable to save role (${code}).` : "Unable to save role." },
      { status: 500 },
    );
  }
}

