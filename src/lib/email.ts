import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

function readEmailConfig() {
  try {
    const env = getCloudflareContext().env;
    const resendApiKey = (env.RESEND_API_KEY || process.env.RESEND_API_KEY || "").trim();
    const fromAddress = (
      env.EMAIL_FROM ||
      process.env.EMAIL_FROM ||
      "BlackStudy <onboarding@resend.dev>"
    ).trim();
    return { resendApiKey, fromAddress };
  } catch {
    return {
      resendApiKey: (process.env.RESEND_API_KEY || "").trim(),
      fromAddress: (process.env.EMAIL_FROM || "BlackStudy <onboarding@resend.dev>").trim(),
    };
  }
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendArticleDropEmail(params: {
  toEmail: string;
  recipientName: string;
  authorName: string;
  authorUsername: string;
  articleTitle: string;
  articleSummary: string;
  articleUrl: string;
  seriesTitle?: string | null;
  seriesOrder?: number | null;
}): Promise<"sent" | "queued" | "failed"> {
  const { resendApiKey, fromAddress } = readEmailConfig();
  if (!resendApiKey) {
    // Email transport not configured in .dev.vars / secrets; record cleanly without spoofing delivery.
    return "queued";
  }

  const seriesLine = params.seriesTitle
    ? `Series: ${params.seriesTitle}${params.seriesOrder ? ` (Part ${params.seriesOrder})` : ""}`
    : null;

  const subject = `${params.authorName} (@${params.authorUsername}) dropped a new guide on BlackStudy`;

  const text = [
    `Hi ${params.recipientName},`,
    "",
    `${params.authorName} (@${params.authorUsername}) just published a new study guide on BlackStudy:`,
    params.articleTitle,
    ...(seriesLine ? [seriesLine] : []),
    "",
    params.articleSummary,
    "",
    `Read it now: ${params.articleUrl}`,
  ].join("\n");

  const html = `
    <div style="background:#0b0d0c;color:#f1f0e8;padding:32px;font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #2a2b28;border-radius:8px;">
      <p style="color:#c8f169;font-size:12px;letter-spacing:1px;text-transform:uppercase;margin:0 0 12px;">BlackStudy Drop Alert</p>
      <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px;color:#f1f0e8;">${escapeHtml(params.articleTitle)}</h1>
      <p style="font-size:14px;color:#96958f;margin:0 0 16px;">By <strong style="color:#f1f0e8;">${escapeHtml(params.authorName)}</strong> (@${escapeHtml(params.authorUsername)})${seriesLine ? ` &middot; ${escapeHtml(seriesLine)}` : ""}</p>
      <p style="font-size:15px;line-height:1.6;color:#f1f0e8;margin:0 0 24px;">${escapeHtml(params.articleSummary)}</p>
      <a href="${escapeHtml(params.articleUrl)}" style="display:inline-block;background:#c8f169;color:#0b0d0c;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:4px;">Read article</a>
    </div>
  `.trim();

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.toEmail],
        subject,
        text,
        html,
      }),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
