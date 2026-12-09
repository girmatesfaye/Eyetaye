import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "#0A0A0C",
          color: "#FFFFFF",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <svg width="64" height="64" viewBox="0 0 40 40" fill="none">
            <rect width="40" height="40" rx="11" fill="#252A34" />
            <path
              d="M6.5 20C9.7 13.8 14.5 10.5 20 10.5C25.5 10.5 30.3 13.8 33.5 20C30.3 26.2 25.5 29.5 20 29.5C14.5 29.5 9.7 26.2 6.5 20Z"
              stroke="#EAEAEA"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <circle cx="20" cy="20" r="6.25" fill="#FF2E63" />
            <path d="M18.1 16.9L23.5 20L18.1 23.1V16.9Z" fill="#08D9D6" />
          </svg>
          <span style={{ fontSize: 44, fontWeight: 800, letterSpacing: "-0.02em" }}>
            EYETAYE
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "900px" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "16px",
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.08,
              color: "#FFFFFF",
            }}
          >
            <span>Your Perspective.</span>
            <span style={{ color: "#FF2E63" }}>Your Influence.</span>
          </div>
          <div style={{ fontSize: 28, lineHeight: 1.4, color: "#EAEAEA" }}>
            Creator marketing marketplace connecting creators and businesses through content,
            influence, and creator-powered campaigns.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #252A34",
            paddingTop: "24px",
            fontSize: 22,
            color: "#9CA3B0",
          }}
        >
          <span>eyetaye.com</span>
          <span style={{ color: "#08D9D6", fontWeight: 700 }}>Creator Marketing Marketplace</span>
        </div>
      </div>
    ),
    size,
  );
}

