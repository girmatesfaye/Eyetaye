import { NextResponse } from "next/server";
import { z } from "zod";
import { isEmailVerificationEnforced } from "@/lib/auth/email-verification";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/server";
import { notifyAdminNewAppeal } from "@/lib/telegram/notify";

const appealSchema = z.object({
  reason: z.string().trim().min(10, "Please provide a detailed reason (at least 10 characters)."),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "CREATOR") {
    return NextResponse.json({ error: "Only creators can appeal submissions." }, { status: 403 });
  }

  if (await isRateLimited(`appeal:${session.userId}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many appeal requests. Please wait a few minutes and try again." }, { status: 429 });
  }

  if (isEmailVerificationEnforced()) {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { email: true, emailVerifiedAt: true },
    });
    if (user?.email && !user.emailVerifiedAt) {
      return NextResponse.json(
        { error: "Verify your email address before submitting an appeal." },
        { status: 403 },
      );
    }
  }

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = appealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }

  const { reason } = parsed.data;

  const submission = await prisma.submission.findUnique({
    where: { id },
    include: {
      appeals: { where: { userId: session.userId } },
      campaign: { select: { title: true } },
    },
  });

  if (!submission) {
    return NextResponse.json({ error: "Submission not found." }, { status: 404 });
  }
  if (submission.userId !== session.userId) {
    return NextResponse.json({ error: "You can only appeal your own submissions." }, { status: 403 });
  }
  if (submission.status !== "REJECTED") {
    return NextResponse.json({ error: "Only rejected submissions can be appealed." }, { status: 409 });
  }
  if (submission.appeals.length > 0) {
    return NextResponse.json({ error: "You have already appealed this submission." }, { status: 409 });
  }

  const appeal = await prisma.appeal.create({
    data: {
      submissionId: id,
      userId: session.userId,
      reason,
      status: "OPEN",
    },
  });

  void notifyAdminNewAppeal({
    campaignTitle: submission.campaign.title,
    reason,
  });

  return NextResponse.json({ appeal }, { status: 201 });
}
