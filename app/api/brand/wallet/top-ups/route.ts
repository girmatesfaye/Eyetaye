// Lists wallet funding requests and creates new pending top-ups for the current brand.
import { NextResponse } from "next/server";
import { requireBrandApi, parseBrandJsonRequest } from "@/lib/brand/http";
import { BrandWalletTopUpError, createBrandWalletTopUp, createBrandWalletTopUpSchema, listBrandWalletTopUps } from "@/lib/brand/wallet-topups";
import { getBrandIdForUser, getBrandWalletBalance } from "@/lib/brand/refunds";
import { getBankTransferInstructions } from "@/lib/brand/bank-instructions";
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";

export async function GET(request: Request) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;
  try {
    const brandId = await getBrandIdForUser(auth.session.userId);
    if (!brandId) return NextResponse.json({ error: "Brand workspace not found." }, { status: 403 });
    const campaignId = new URL(request.url).searchParams.get("campaignId") ?? undefined;
    const [topUps, balanceSantim, enabled] = await Promise.all([
      listBrandWalletTopUps(auth.session.userId, campaignId),
      getBrandWalletBalance(brandId),
      isFeatureEnabled(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED),
    ]);
    return NextResponse.json({ topUps, balanceSantim, enabled, bankInstructions: getBankTransferInstructions() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load wallet top-ups.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;
  if (!(await isFeatureEnabled(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED))) {
    return NextResponse.json({ error: "Wallet top-ups are currently disabled." }, { status: 403 });
  }
  const parsed = await parseBrandJsonRequest(request, createBrandWalletTopUpSchema);
  if (!parsed.success) return parsed.response;
  try {
    const topUp = await createBrandWalletTopUp(auth.session.userId, parsed.data);
    return NextResponse.json({ topUp }, { status: 201 });
  } catch (error) {
    const status = error instanceof BrandWalletTopUpError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Unable to create wallet top-up.";
    return NextResponse.json({ error: message }, { status });
  }
}
