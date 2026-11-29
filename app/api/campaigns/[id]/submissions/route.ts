import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { createClipSubmission, SubmissionError } from "@/lib/campaigns/submissions";

const submissionSchema = z.object({
  postUrl: z.string().trim().url().max(2048),
  socialAccountId: z.string().cuid(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.role !== "CREATOR") return NextResponse.json({ error: "Creator access required." }, { status: 403 });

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