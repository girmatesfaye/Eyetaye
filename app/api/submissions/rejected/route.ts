import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator access required." }, { status: 403 });
  }

  const submissions = await prisma.submission.findMany({
    where: {
      userId: session.userId,
      status: "REJECTED",
    },
    orderBy: { submittedAt: "desc" },
    include: {
      campaign: { select: { id: true, title: true } },
      appeals: {
        select: {
          id: true,
          status: true,
          reason: true,
          adminNote: true,
          createdAt: true,
          resolvedAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  return NextResponse.json({ submissions }, { headers: { "Cache-Control": "private, no-store" } });
}
