// Brand API route for submitting or updating manual bank transfer proof when TRUSTED_MANUAL_TRANSFER_ENABLED is active.
import { NextResponse } from "next/server";
import {
  brandErrorResponse,
  parseBrandJsonRequest,
  requireBrandApi,
} from "@/lib/brand/http";
import {
  submitBrandTransferProof,
  submitBrandTransferProofSchema,
} from "@/lib/brand/campaigns";
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";

// Handles POST requests from authenticated brand owners to submit a unique bank transaction ID and receipt proof.
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  const enabled = await isFeatureEnabled(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED);
  if (!enabled) {
    return NextResponse.json(
      { error: "Trusted manual transfer proof submission is currently disabled." },
      { status: 403 },
    );
  }

  const parsed = await parseBrandJsonRequest(request, submitBrandTransferProofSchema);
  if (!parsed.success) return parsed.response;

  try {
    const { id } = await context.params;
    const transferProof = await submitBrandTransferProof(
      auth.session.userId,
      id,
      parsed.data,
    );
    return NextResponse.json({ transferProof });
  } catch (error) {
    return brandErrorResponse(error);
  }
}
