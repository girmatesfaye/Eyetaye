import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePrimaryBrandId } from "@/lib/brand/campaigns";
import { brandErrorResponse, parseBrandJsonRequest, requireBrandApi } from "@/lib/brand/http";
import {
  getBrandUnfundedAccessStatus,
  redeemUnfundedAccessCode,
  UnfundedAccessError,
} from "@/lib/brand/unfunded-access";

const redeemPassSchema = z
  .object({
    code: z.string().trim().min(1, "Partner pass code is required.").max(100),
  })
  .strict();

export async function GET() {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  try {
    const brandId = await requirePrimaryBrandId(auth.session.userId);
    const status = await getBrandUnfundedAccessStatus(brandId);
    return NextResponse.json(status);
  } catch (error) {
    if (error instanceof UnfundedAccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return brandErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  const parsed = await parseBrandJsonRequest(request, redeemPassSchema);
  if (!parsed.success) return parsed.response;

  try {
    const brandId = await requirePrimaryBrandId(auth.session.userId);
    const result = await redeemUnfundedAccessCode(
      brandId,
      auth.session.userId,
      parsed.data.code,
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UnfundedAccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return brandErrorResponse(error);
  }
}
