import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { usernameSchema } from "@/lib/profile/validation";

const schema = z.object({
  displayName: z.string().trim().max(80).optional().or(z.literal("")),
  username: usernameSchema.optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a valid display name and username." },
      { status: 400 },
    );
  }

  const displayName = parsed.data.displayName?.trim();
  const username = parsed.data.username?.trim().toLowerCase();

  try {
    const updated = await prisma.user.updateMany({
      where: { id: session.userId, role: "CREATOR" },
      data: {
        onboardingCompletedAt: new Date(),
        ...(displayName ? { name: displayName } : {}),
        ...(username ? { username } : {}),
      },
    });

    if (updated.count !== 1) {
      return NextResponse.json({ error: "Only creator accounts can update a creator profile." }, { status: 403 });
    }

    return NextResponse.json({ ok: true, next: "/discover" });
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json({ error: "That username is already taken." }, { status: 409 });
    }
    throw error;
  }
}
