import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

const idSchema = z.string().cuid();

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.role !== "CREATOR") return NextResponse.json({ error: "Creator access required." }, { status: 403 });

  const parsed = idSchema.safeParse((await context.params).id);
  if (!parsed.success) return NextResponse.json({ error: "Invalid social account." }, { status: 400 });

  const account = await prisma.socialAccount.findUnique({
    where: { id: parsed.data },
    include: {
      submissions: {
        where: {
          status: { in: ["APPROVED", "PENDING_REVIEW"] },
          campaign: { status: "LIVE" },
        },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!account) return NextResponse.json({ error: "Social account not found." }, { status: 404 });
  if (account.userId !== session.userId) return NextResponse.json({ error: "You do not own this social account." }, { status: 403 });
  if (account.submissions.length > 0) {
    return NextResponse.json({ error: "This account cannot be unlinked while it has pending or approved submissions in a live campaign." }, { status: 409 });
  }

  await prisma.socialAccount.update({
    where: { id: account.id },
    data: { isActive: false },
  });

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
