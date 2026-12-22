import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/http";
import { prisma } from "@/lib/prisma";
import { notifyClipApproved } from "@/lib/telegram/notify";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { id } = await params;

  const submission = await prisma.submission.findUnique({
    where: { id },
    include: {
      user: { select: { telegramChatId: true, alertsEnabled: true } },
      campaign: { select: { title: true } },
    },
  });

  if (!submission) {
    return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  }
  if (submission.status !== "PENDING_REVIEW") {
    return NextResponse.json({ error: "Submission is not pending review." }, { status: 409 });
  }

  const updated = await prisma.submission.update({
    where: { id },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
      rejectionReason: null,
    },
  });

  // Fire-and-forget Telegram notification
  if (submission.user.alertsEnabled) {
    void notifyClipApproved(submission.user.telegramChatId, submission.campaign.title);
  }

  return NextResponse.json({ submission: updated });
}
