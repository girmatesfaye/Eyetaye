import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { runSubmissionPreflight } from "@/lib/campaigns/submissions";

const preflightSchema = z.object({
  postUrl: z.string().trim().max(2048),
  socialAccountId: z.string().cuid().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.role !== "CREATOR") return NextResponse.json({ error: "Creator access required." }, { status: 403 });

  const [params, body] = await Promise.all([
    context.params,
    request.json().catch(() => null),
  ]);

  const parsed = preflightSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid post URL." }, { status: 400 });
  }

  const result = await runSubmissionPreflight({
    campaignId: params.id,
    userId: session.userId,
    postUrl: parsed.data.postUrl,
    socialAccountId: parsed.data.socialAccountId,
  });

  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}

