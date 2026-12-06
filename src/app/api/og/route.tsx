import { ImageResponse } from "next/og";

function clampText(raw: string | null, fallback: string, maxLen: number): string {
  const cleaned = (raw ?? "").replace(/[\r\n\t]+/g, " ").trim();
  if (!cleaned) return fallback;
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trimEnd()}…` : cleaned;
}

/**
 * Dynamic PNG Open Graph card rendered in BlackStudy's Ink × Ivory × Acid Lime
 * palette without external font fetches so CSP and Edge/Worker constraints stay clean.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = clampText(
    searchParams.get("title"),
    "BlackStudy: notes, papers and videos for every course",
    110,
  );
  const subtitle = clampText(
    searchParams.get("subtitle"),
    "Verified academic syllabi, notes, previous-year papers and open library resources.",
    160,
  );
  const eyebrow = clampText(searchParams.get("eyebrow"), "BLACKSTUDY OPEN LIBRARY", 40).toUpperCase();
  const code = clampText(searchParams.get("code"), "", 24).toUpperCase();

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0B0D0C",
          color: "#F1F0E8",
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          borderTop: "6px solid #C8F169",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "14px",
                height: "14px",
                borderRadius: "9999px",
                backgroundColor: "#C8F169",
              }}
            />
            <span
              style={{
                fontSize: "20px",
                letterSpacing: "0.14em",
                color: "#C8F169",
                fontWeight: 600,
              }}
            >
              {eyebrow}
            </span>
          </div>
          {code ? (
            <span
              style={{
                fontSize: "20px",
                letterSpacing: "0.08em",
                color: "#0B0D0C",
                backgroundColor: "#C8F169",
                padding: "8px 16px",
                borderRadius: "9999px",
                fontWeight: 700,
              }}
            >
              {code}
            </span>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "1020px" }}>
          <div
            style={{
              fontSize: title.length > 64 ? "50px" : "60px",
              lineHeight: 1.08,
              letterSpacing: "-0.025em",
              color: "#F1F0E8",
              fontWeight: 700,
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.4,
              color: "#989C96",
              fontWeight: 400,
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #262A27",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#989C96",
          }}
        >
          <span style={{ color: "#F1F0E8", fontWeight: 600 }}>BlackStudy</span>
          <span>Free · Open Syllabus Index · No Login Required</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    },
  );
}
