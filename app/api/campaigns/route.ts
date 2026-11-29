import { NextResponse } from "next/server";
import {
  campaignListQuerySchema,
  campaignsForSection,
  isTransientDatabaseConnectionError,
  listPublicCampaigns,
} from "@/lib/campaigns/public";

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const parsed = campaignListQuerySchema.safeParse({
    type: searchParams.get("type") ?? "ALL",
    platform: searchParams.get("platform") ?? "ALL",
    q: searchParams.get("q") ?? undefined,
    language: searchParams.get("language") ?? undefined,
    category: searchParams.get("category") ?? undefined,
    section: searchParams.get("section") ?? "all",
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Campaign filters are invalid." }, { status: 400 });
  }

  const { section, ...filters } = parsed.data;
  try {
    const campaigns = await listPublicCampaigns(filters);
    return NextResponse.json(
      { campaigns: campaignsForSection(campaigns, section) },
      { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=60" } },
    );
  } catch (error) {
    if (!isTransientDatabaseConnectionError(error)) throw error;
    return NextResponse.json(
      { error: "Campaigns are temporarily unavailable. Please try again." },
      { status: 503, headers: { "Retry-After": "15", "Cache-Control": "no-store" } },
    );
  }
}