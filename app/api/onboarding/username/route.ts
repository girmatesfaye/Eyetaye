import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

const usernameSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]{3,24}$/, "Use 3–24 lowercase letters and numbers only."),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("username") ?? "";
  const parsed = usernameSchema.safeParse({ username: raw });
  if (!parsed.success) {
    return NextResponse.json({ available: false, error: parsed.error.issues[0]?.message ?? "Invalid username." });
  }

  const existing = await prisma.user.findUnique({
    where: { username: parsed.data.username },
    select: { id: true },
  });

  return NextResponse.json({ available: !existing });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = usernameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid username." },
        { status: 400 },
      );
    }

    const { username } = parsed.data;
    const existing = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    if (existing && existing.id !== session.userId) {
      return NextResponse.json({ error: "That username is already taken." }, { status: 409 });
    }

    await prisma.user.update({
      where: { id: session.userId },
      data: {
        username,
        onboardingCompletedAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true, next: "/discover" });
  } catch (error) {
    console.error("Onboarding username error:", error);
    return NextResponse.json({ error: "Unable to save username." }, { status: 500 });
  }
}

