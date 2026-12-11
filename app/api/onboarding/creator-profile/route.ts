import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  displayName: z.string().trim().max(80).optional().or(z.literal("")),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a display name of 80 characters or fewer." }, { status: 400 });
  }

  const displayName = parsed.data.displayName?.trim();
  const updated = await prisma.user.updateMany({
    where: { id: session.userId, role: "CREATOR" },
    data: {
      onboardingCompletedAt: new Date(),
      ...(displayName ? { name: displayName } : {}),
    },
  });

  if (updated.count !== 1) {
    return NextResponse.json({ error: "Only creator accounts can update a creator profile." }, { status: 403 });
  }

  return NextResponse.json({ ok: true, next: "/discover" });
}
