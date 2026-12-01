import { NextResponse } from "next/server";
import { isTransientDatabaseConnectionError } from "@/lib/campaigns/public";
import { getPublicCampaignReport } from "@/lib/reports/public-report";

export async function GET(
  _request: Request,
  context: { params: Promise<{ publicReportToken: string }> },
) {
  const { publicReportToken } = await context.params;

  let report;
  try {
    report = await getPublicCampaignReport(publicReportToken);
  } catch (error) {
    if (!isTransientDatabaseConnectionError(error)) {
      throw error;
    }
    return NextResponse.json(
      { error: "Campaign report is temporarily unavailable. Please try again." },
      { status: 503, headers: { "Retry-After": "15", "Cache-Control": "no-store" } },
    );
  }

  if (!report) {
    return NextResponse.json(
      { error: "Campaign report not found." },
      { status: 404 },
    );
  }

  const cacheControl = report.financials.isSettled
    ? "public, max-age=300"
    : "public, max-age=30";

  return NextResponse.json({ report }, { headers: { "Cache-Control": cacheControl } });
}

