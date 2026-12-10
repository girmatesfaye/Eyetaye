// Admin API route for requesting clarification or rejecting a brand-submitted manual transfer proof.
import { NextResponse } from "next/server";
import {
  reviewAdminTransferProof,
  reviewTransferProofSchema,
} from "@/lib/admin/campaigns";
import {
  campaignErrorResponse,
  parseJsonRequest,
  requireAdminApi,
} from "@/lib/admin/http";
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";

// Handles POST requests from admins to request clarification or reject a manual transfer proof.
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const enabled = await isFeatureEnabled(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED);
  if (!enabled) {
    return NextResponse.json(
      { error: "Trusted manual transfer review is currently disabled." },
      { status: 403 },
    );
  }

  const parsed = await parseJsonRequest(request, reviewTransferProofSchema);
  if (!parsed.success) return parsed.response;

  try {
    const { id } = await context.params;
    const transferProof = await reviewAdminTransferProof(
      id,
      parsed.data,
      auth.session.userId,
    );
    return NextResponse.json({ transferProof });
  } catch (error) {
    return campaignErrorResponse(error);
  }
}

