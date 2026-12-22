import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi, parseJsonRequest } from "@/lib/admin/http";
import { prisma } from "@/lib/prisma";
import { notifyAppealResolved } from "@/lib/telegram/notify";

const resolveSchema = z.object({
  outcome: z.enum(["UPHELD", "OVERRULED"]),
  adminNote: z.string().trim().optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { id } = await params;

  const parsed = await parseJsonRequest(request, resolveSchema);
  if (!parsed.success) return parsed.response;

  const { outcome, adminNote } = parsed.data;

  const appeal = await prisma.appeal.findUnique({
    where: { id },
    include: {
      user: { select: { telegramChatId: true, alertsEnabled: true } },
      submission: {
        select: {
          id: true,
          status: true,
          campaign: { select: { title: true } },
        },
      },
    },
  });

  if (!appeal) {
    return NextResponse.json({ error: "Appeal not found." }, { status: 404 });
  }
  if (appeal.status !== "OPEN") {
    return NextResponse.json({ error: "Appeal has already been resolved." }, { status: 409 });
  }

  // Use a transaction: resolve appeal + optionally re-approve the submission
  const updatedAppeal = await prisma.$transaction(async (tx) => {
    const resolvedAppeal = await tx.appeal.update({
      where: { id },
      data: {
        status: outcome,
        adminNote: adminNote ?? null,
        resolvedById: auth.session.userId,
        resolvedAt: new Date(),
      },
    });

    if (outcome === "OVERRULED") {
      await tx.submission.update({
        where: { id: appeal.submissionId },
        data: {
          status: "APPROVED",
          approvedAt: new Date(),
          rejectionReason: null,
        },
      });
    }

    return resolvedAppeal;
  });

  // Fire-and-forget Telegram notification
  if (appeal.user.alertsEnabled) {
    void notifyAppealResolved(
      appeal.user.telegramChatId,
      appeal.submission.campaign.title,
      outcome,
      adminNote,
    );
  }

  return NextResponse.json({ appeal: updatedAppeal });
}
