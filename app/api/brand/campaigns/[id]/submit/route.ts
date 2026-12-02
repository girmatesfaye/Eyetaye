// Brand campaign submission endpoint enforcing ownership, rights confirmation, and email verification.
import { NextResponse } from "next/server";
import { isEmailVerificationEnforced } from "@/lib/auth/email-verification";
import {
  submitBrandCampaign,
  submitBrandCampaignSchema,
} from "@/lib/brand/campaigns";
import {
  brandErrorResponse,
  parseBrandJsonRequest,
  requireBrandApi,
} from "@/lib/brand/http";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  if (isEmailVerificationEnforced()) {
    const user = await prisma.user.findUnique({
      where: { id: auth.session.userId },
      select: { email: true, emailVerifiedAt: true },
    });
    if (user?.email && !user.emailVerifiedAt) {
      return NextResponse.json(
        { error: "Verify your email address before submitting a campaign for review." },
        { status: 403 },
      );
    }
  }

  let body: unknown = {};
  const text = await request.text();
  if (text.trim().length > 0) {
    const parsed = await parseBrandJsonRequest(
      new Request(request.url, { method: "POST", body: text, headers: request.headers }),
      submitBrandCampaignSchema,
    );
    if (!parsed.success) return parsed.response;
    body = parsed.data;
  }

  try {
    const { id } = await context.params;
    const campaign = await submitBrandCampaign(
      auth.session.userId,
      id,
      submitBrandCampaignSchema.parse(body),
    );
    return NextResponse.json({ campaign });
  } catch (error) {
    return brandErrorResponse(error);
  }
}

