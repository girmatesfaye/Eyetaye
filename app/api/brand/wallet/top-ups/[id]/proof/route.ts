// Accepts or updates proof for an authenticated brand wallet top-up.
import { NextResponse } from "next/server";
import { requireBrandApi, parseBrandJsonRequest } from "@/lib/brand/http";
import { BrandWalletTopUpError, submitBrandWalletTopUpProof, submitBrandWalletTopUpProofSchema } from "@/lib/brand/wallet-topups";
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;
  if (!(await isFeatureEnabled(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED))) {
    return NextResponse.json({ error: "New wallet top-up proof submissions are currently disabled." }, { status: 403 });
  }
  const parsed = await parseBrandJsonRequest(request, submitBrandWalletTopUpProofSchema);
  if (!parsed.success) return parsed.response;
  try {
    const { id } = await context.params;
    const topUp = await submitBrandWalletTopUpProof(auth.session.userId, id, parsed.data);
    return NextResponse.json({ topUp });
  } catch (error) {
    const status = error instanceof BrandWalletTopUpError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Unable to submit wallet top-up proof.";
    return NextResponse.json({ error: message }, { status });
  }
}
