import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi, parseJsonRequest } from "@/lib/admin/http";
import { prisma } from "@/lib/prisma";
import { notifyClipRejected } from "@/lib/telegram/notify";

const rejectSchema = z.object({
  rejectionReason: z.string().trim().min(1, "Rejection reason is required."),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { id } = await params;

  const parsed = await parseJsonRequest(request, rejectSchema);
  if (!parsed.success) return parsed.response;

  const { rejectionReason } = parsed.data;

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
  if (submission.status !== "PENDING_REVIEW" && submission.status !== "APPROVED") {
    return NextResponse.json({ error: "Only pending or unsettled approved submissions can be rejected." }, { status: 409 });
  }

  const updated = await prisma.submission.update({
    where: { id },
    data: {
      status: "REJECTED",
      rejectionReason,
      approvedAt: null,
    },
  });

  // Fire-and-forget Telegram notification
  if (submission.user.alertsEnabled) {
    void notifyClipRejected(submission.user.telegramChatId, submission.campaign.title, rejectionReason);
  }

  return NextResponse.json({ submission: updated });
}
