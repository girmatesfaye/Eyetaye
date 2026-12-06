import { NextResponse } from "next/server";
import { verifyAdminDeposit, verifyDepositSchema } from "@/lib/admin/campaigns";
import { campaignErrorResponse, parseJsonRequest, requireAdminApi } from "@/lib/admin/http";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const parsed = await parseJsonRequest(request, verifyDepositSchema);
  if (!parsed.success) return parsed.response;

  try {
    const { id } = await context.params;
    const result = await verifyAdminDeposit(id, parsed.data, auth.session.userId);
    return NextResponse.json(result);
  } catch (error) {
    return campaignErrorResponse(error);
  }
}