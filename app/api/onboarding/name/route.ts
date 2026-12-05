import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

const nameSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(100),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = nameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid name." },
        { status: 400 },
      );
    }

    await prisma.user.update({
      where: { id: session.userId },
      data: { name: parsed.data.name },
    });

    return NextResponse.json({ ok: true, next: "/onboarding/company" });
  } catch (error) {
    console.error("Onboarding name error:", error);
    const code = (error as { code?: string })?.code;
    return NextResponse.json(
      { error: code ? `Unable to save name (${code}).` : "Unable to save name." },
      { status: 500 },
    );
  }
}

