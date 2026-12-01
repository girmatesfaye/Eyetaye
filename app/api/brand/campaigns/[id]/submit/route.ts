import { NextResponse } from "next/server";
import {
  submitBrandCampaign,
  submitBrandCampaignSchema,
} from "@/lib/brand/campaigns";
import {
  brandErrorResponse,
  parseBrandJsonRequest,
  requireBrandApi,
} from "@/lib/brand/http";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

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

