// Dynamic OpenGraph image route rendering campaign report KPIs for rich Telegram and social link previews.
import { ImageResponse } from "next/og";
import { getPublicCampaignReport } from "@/lib/reports/public-report";
import { formatEtb } from "@/lib/utils";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ReportOpenGraphImage({
  params,
}: {
  params: Promise<{ publicReportToken: string }>;
}) {
  const { publicReportToken } = await params;
  const report = await getPublicCampaignReport(publicReportToken).catch(() => null);

  if (!report) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "#0A0F14",
            color: "#F6F1E9",
            fontFamily: "Manrope, sans-serif",
          }}
        >
          <div style={{ fontSize: 42, fontWeight: 800, color: "#C6601F" }}>Eyetaye</div>
          <div style={{ fontSize: 28, marginTop: 12 }}>Verified Campaign Report</div>
        </div>
      ),
      size,
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#0A0F14",
          color: "#F6F1E9",
          fontFamily: "Manrope, sans-serif",
          border: "4px solid #0F3D3E",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              fontSize: 28,
              fontWeight: 800,
              color: "#7FB3B8",
            }}
          >
            Eyetaye · Campaign Report
          </div>
          <div
            style={{
              padding: "8px 18px",
              borderRadius: 999,
              backgroundColor: "rgba(6, 214, 160, 0.16)",
              border: "1px solid #06D6A0",
              color: "#06D6A0",
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            {report.campaign.status}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 24, color: "#EADCC8" }}>{report.campaign.brandName}</div>
          <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1.15 }}>
            {report.campaign.title.slice(0, 72)}
          </div>
        </div>

        <div style={{ display: "flex", gap: 24 }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              padding: 24,
              borderRadius: 20,
              backgroundColor: "#0F3D3E",
              border: "1px solid #2E6F73",
            }}
          >
            <span style={{ fontSize: 18, color: "#EADCC8" }}>Verified Views</span>
            <span style={{ fontSize: 36, fontWeight: 800, color: "#06D6A0", marginTop: 8 }}>
              {report.metrics.totalVerifiedViews.toLocaleString("en-US")}
            </span>
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              padding: 24,
              borderRadius: 20,
              backgroundColor: "#0F3D3E",
              border: "1px solid #2E6F73",
            }}
          >
            <span style={{ fontSize: 18, color: "#EADCC8" }}>Approved Clips</span>
            <span style={{ fontSize: 36, fontWeight: 800, color: "#F6F1E9", marginTop: 8 }}>
              {report.metrics.totalApprovedClips.toLocaleString("en-US")}
            </span>
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              padding: 24,
              borderRadius: 20,
              backgroundColor: "#0F3D3E",
              border: "1px solid #2E6F73",
            }}
          >
            <span style={{ fontSize: 18, color: "#EADCC8" }}>Budget Spent</span>
            <span style={{ fontSize: 36, fontWeight: 800, color: "#C6601F", marginTop: 8 }}>
              {formatEtb(report.metrics.budgetSpentSantim)}
            </span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}

