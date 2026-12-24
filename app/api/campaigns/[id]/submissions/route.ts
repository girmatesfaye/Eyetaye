import { NextResponse } from "next/server";
import { z } from "zod";
import { isEmailVerificationEnforced } from "@/lib/auth/email-verification";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { getSession } from "@/lib/auth/server";
import { createClipSubmission, SubmissionError } from "@/lib/campaigns/submissions";
import { prisma } from "@/lib/prisma";

const submissionSchema = z.object({
  postUrl: z.string().trim().url().max(2048),
  socialAccountId: z.string().cuid(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.role !== "CREATOR") return NextResponse.json({ error: "Creator access required." }, { status: 403 });

  if (await isRateLimited(`submission:${session.userId}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many clip submissions. Please wait a few minutes and try again." }, { status: 429 });
  }

  if (isEmailVerificationEnforced()) {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { email: true, emailVerifiedAt: true },
    });
    if (user?.email && !user.emailVerifiedAt) {
      return NextResponse.json(
        { error: "Verify your email address before submitting a clip." },
        { status: 403 },
      );
    }
  }

  const [params, body] = await Promise.all([
    context.params,
    request.json().catch(() => null),
  ]);
  const parsed = submissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid post URL and choose a linked social account." }, { status: 400 });
  }

  try {
    const submission = await createClipSubmission({
      campaignId: params.id,
      userId: session.userId,
      ...parsed.data,
    });
    return NextResponse.json({ submission }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof SubmissionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}