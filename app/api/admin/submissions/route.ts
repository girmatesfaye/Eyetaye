import { NextResponse } from "next/server";
import type { SubmissionStatus } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin/http";
import { prisma } from "@/lib/prisma";

const ALLOWED_STATUSES: SubmissionStatus[] = ["PENDING_REVIEW", "APPROVED", "REJECTED", "SETTLED"];

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const rawStatus = searchParams.get("status") ?? "PENDING_REVIEW";
  const status: SubmissionStatus = ALLOWED_STATUSES.includes(rawStatus as SubmissionStatus)
    ? (rawStatus as SubmissionStatus)
    : "PENDING_REVIEW";

  const submissions = await prisma.submission.findMany({
    where: { status },
    orderBy: { submittedAt: status === "PENDING_REVIEW" ? "asc" : "desc" },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          telegramUsername: true,
          telegramChatId: true,
        },
      },
      campaign: {
        select: {
          id: true,
          title: true,
          brief: true,
          type: true,
        },
      },
      socialAccount: {
        select: {
          handle: true,
          platform: true,
        },
      },
    },
  });

  return NextResponse.json({ submissions }, { headers: { "Cache-Control": "private, no-store" } });
}
