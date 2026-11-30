import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/http";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const appeals = await prisma.appeal.findMany({
    where: { status: "OPEN" },
    orderBy: { createdAt: "asc" },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          telegramUsername: true,
          telegramChatId: true,
        },
      },
      submission: {
        select: {
          id: true,
          postUrl: true,
          platform: true,
          rejectionReason: true,
          status: true,
          campaign: {
            select: {
              id: true,
              title: true,
              brief: true,
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ appeals }, { headers: { "Cache-Control": "private, no-store" } });
}
