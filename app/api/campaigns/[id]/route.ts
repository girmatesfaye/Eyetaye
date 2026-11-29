import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import { getPublicCampaignDetails, isTransientDatabaseConnectionError } from "@/lib/campaigns/public";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const [{ id }, session] = await Promise.all([context.params, getSession()]);
  const creatorId = session?.role === "CREATOR" ? session.userId : undefined;
  let campaign;
  try {
    campaign = await getPublicCampaignDetails(id, creatorId);
  } catch (error) {
    if (!isTransientDatabaseConnectionError(error)) throw error;
    return NextResponse.json(
      { error: "Campaign details are temporarily unavailable. Please try again." },
      { status: 503, headers: { "Retry-After": "15", "Cache-Control": "no-store" } },
    );
  }
  if (!campaign) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });

  return NextResponse.json(
    { campaign },
    { headers: { "Cache-Control": creatorId ? "private, no-store" : "public, max-age=30" } },
  );
}