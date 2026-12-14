import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type EmailProvider = "resend" | "brevo" | "sendgrid" | "smtp2go";

type EmailConfig = {
  provider: EmailProvider | null;
  apiKey: string;
  fromName: string;
  fromEmail: string;
  configured: boolean;
};

let warnedAboutMissingConfig = false;

function readEnv(name: string) {
  try {
    const env = getCloudflareContext().env as unknown as Record<string, string | undefined>;
    const value = env[name];
    if (typeof value === "string" && value.trim()) return value.trim();
  } catch {
    // Local scripts and tests have no Cloudflare context.
  }
  return (process.env[name] || "").trim();
}

function splitFromAddress(value: string) {
  const match = value.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match) {
    return { name: match[1] || "BlackStudy", email: match[2]?.trim() ?? "" };
  }
  return { name: "BlackStudy", email: value.trim() };
}

function readEmailConfig(): EmailConfig {
  const explicit = readEnv("EMAIL_PROVIDER").toLowerCase();
  const keys: Record<EmailProvider, string> = {
    resend: readEnv("RESEND_API_KEY"),
    brevo: readEnv("BREVO_API_KEY"),
    sendgrid: readEnv("SENDGRID_API_KEY"),
    smtp2go: readEnv("SMTP2GO_API_KEY"),
  };

  let provider: EmailProvider | null = null;
  if (
    explicit === "brevo" ||
    explicit === "sendgrid" ||
    explicit === "resend" ||
    explicit === "smtp2go"
  ) {
    provider = explicit;
  } else {
    provider =
      (["resend", "brevo", "sendgrid", "smtp2go"] as const).find((name) => keys[name]) ?? null;
  }

  const apiKey = provider ? keys[provider] : "";
  const from = splitFromAddress(readEnv("EMAIL_FROM"));
  return {
    provider: provider && apiKey ? provider : null,
    apiKey,
    fromName: from.name,
    fromEmail: from.email,
    configured: Boolean(provider && apiKey && from.email),
  };
}

/**
 * Resend's `onboarding@resend.dev` test sender only delivers to the Resend
 * account owner. Brevo and SendGrid accept a single verified sender address
 * (a Gmail address works) without owning a domain, so there is deliberately no
 * fallback: an unconfigured transport reports failure instead of pretending
 * the message was queued.
 */
export function getEmailConfigStatus() {
  const config = readEmailConfig();
  return {
    configured: config.configured,
    provider: config.provider,
    hasApiKey: Boolean(config.apiKey),
    hasFromAddress: Boolean(config.fromEmail),
  };
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

type OutgoingEmail = {
  toEmail: string;
  toName: string;
  subject: string;
  text: string;
  html: string;
};

function logRejection(provider: EmailProvider, response: Response) {
  console.error("[email] Provider rejected a message", {
    provider,
    status: response.status,
    requestId: response.headers.get("x-request-id"),
  });
}

async function sendViaResend(config: EmailConfig, message: OutgoingEmail) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: `${config.fromName} <${config.fromEmail}>`,
      to: [message.toEmail],
      subject: message.subject,
      text: message.text,
      html: message.html,
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    logRejection("resend", response);
    return false;
  }
  return true;
}

async function sendViaBrevo(config: EmailConfig, message: OutgoingEmail) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": config.apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: config.fromName, email: config.fromEmail },
      to: [{ email: message.toEmail, name: message.toName }],
      subject: message.subject,
      textContent: message.text,
      htmlContent: message.html,
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    logRejection("brevo", response);
    return false;
  }
  return true;
}

async function sendViaSendGrid(config: EmailConfig, message: OutgoingEmail) {
  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      personalizations: [
        { to: [{ email: message.toEmail, name: message.toName }] },
      ],
      from: { email: config.fromEmail, name: config.fromName },
      subject: message.subject,
      content: [
        { type: "text/plain", value: message.text },
        { type: "text/html", value: message.html },
      ],
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    logRejection("sendgrid", response);
    return false;
  }
  return true;
}

async function sendViaSmtp2go(config: EmailConfig, message: OutgoingEmail) {
  const response = await fetch("https://api.smtp2go.com/v3/email/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Smtp2go-Api-Key": config.apiKey,
    },
    body: JSON.stringify({
      sender: `${config.fromName} <${config.fromEmail}>`,
      to: [`${message.toName} <${message.toEmail}>`],
      subject: message.subject,
      text_body: message.text,
      html_body: message.html,
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    logRejection("smtp2go", response);
    return false;
  }
  // SMTP2GO reports per-recipient failures with HTTP 200 and a zero success
  // count, so the HTTP status alone is not enough.
  const result = (await response.json().catch(() => null)) as
    | { data?: { succeeded?: number; failures?: unknown[] } }
    | null;
  const succeeded = result?.data?.succeeded ?? 0;
  if (succeeded < 1) {
    console.error("[email] SMTP2GO rejected a drop alert", {
      failures: result?.data?.failures?.length ?? 0,
    });
    return false;
  }
  return true;
}

async function sendWithProvider(config: EmailConfig, message: OutgoingEmail) {
  if (!config.provider) return false;
  if (config.provider === "brevo") return sendViaBrevo(config, message);
  if (config.provider === "sendgrid") return sendViaSendGrid(config, message);
  if (config.provider === "smtp2go") return sendViaSmtp2go(config, message);
  return sendViaResend(config, message);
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
  const config = readEmailConfig();
  if (!config.configured || !config.provider) {
    if (!warnedAboutMissingConfig) {
      warnedAboutMissingConfig = true;
      console.warn(
        "[email] Drop alerts are disabled: set BREVO_API_KEY (or SMTP2GO_API_KEY/SENDGRID_API_KEY/RESEND_API_KEY) and EMAIL_FROM on the Worker.",
      );
    }
    return "failed";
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

  const message: OutgoingEmail = {
    toEmail: params.toEmail,
    toName: params.recipientName,
    subject,
    text,
    html,
  };

  try {
    const sent = await sendWithProvider(config, message);
    return sent ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

/**
 * The verification code for a pending signup. The account row does not exist
 * until this code comes back through `verifySignupOtp`, so a failed send must
 * surface as an error rather than silently leaving the form stuck.
 */
export async function sendSignupOtpEmail(params: {
  toEmail: string;
  recipientName: string;
  code: string;
  expiresMinutes: number;
}): Promise<"sent" | "failed"> {
  const config = readEmailConfig();
  if (!config.configured || !config.provider) {
    if (!warnedAboutMissingConfig) {
      warnedAboutMissingConfig = true;
      console.warn(
        "[email] Signup codes are disabled: set BREVO_API_KEY (or SMTP2GO_API_KEY/SENDGRID_API_KEY/RESEND_API_KEY) and EMAIL_FROM on the Worker.",
      );
    }
    return "failed";
  }

  const subject = `Your BlackStudy verification code: ${params.code}`;
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `Your BlackStudy verification code is ${params.code}.`,
    "",
    `Enter it in the signup tab to finish creating your account. The code expires in ${params.expiresMinutes} minutes.`,
    "",
    "If you did not ask for this, you can ignore the email.",
  ].join("\n");

  const html = `
    <div style="background:#0b0d0c;color:#f1f0e8;padding:32px;font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #2a2b28;border-radius:8px;">
      <p style="color:#c8f169;font-size:12px;letter-spacing:1px;text-transform:uppercase;margin:0 0 12px;">BlackStudy verification</p>
      <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px;color:#f1f0e8;">Your 6-digit code</h1>
      <p style="font-family:monospace;font-size:34px;letter-spacing:8px;font-weight:700;color:#c8f169;margin:0 0 16px;">${escapeHtml(params.code)}</p>
      <p style="font-size:15px;line-height:1.6;color:#f1f0e8;margin:0 0 12px;">Enter this code in the signup tab to finish creating your account. It expires in ${params.expiresMinutes} minutes.</p>
      <p style="font-size:13px;line-height:1.6;color:#96958f;margin:0;">If you did not ask for this, you can ignore the email.</p>
    </div>
  `.trim();

  try {
    const sent = await sendWithProvider(config, {
      toEmail: params.toEmail,
      toName: params.recipientName,
      subject,
      text,
      html,
    });
    return sent ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

/**
 * Password reset code and direct link. The link carries the challenge id, but
 * the code is still required, so a forwarded email alone cannot take over the
 * account.
 */
export async function sendPasswordResetEmail(params: {
  toEmail: string;
  recipientName: string;
  code: string;
  expiresMinutes: number;
  resetUrl: string;
}): Promise<"sent" | "failed"> {
  const config = readEmailConfig();
  if (!config.configured || !config.provider) {
    if (!warnedAboutMissingConfig) {
      warnedAboutMissingConfig = true;
      console.warn(
        "[email] Password resets are disabled: set BREVO_API_KEY (or SMTP2GO_API_KEY/SENDGRID_API_KEY/RESEND_API_KEY) and EMAIL_FROM on the Worker.",
      );
    }
    return "failed";
  }

  const subject = `Your BlackStudy password reset code: ${params.code}`;
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `Your BlackStudy password reset code is ${params.code}.`,
    "",
    `Enter it at ${params.resetUrl} to choose a new password. The code expires in ${params.expiresMinutes} minutes.`,
    "",
    "If you did not ask for this, ignore the email. Your current password still works.",
  ].join("\n");

  const html = `
    <div style="background:#0b0d0c;color:#f1f0e8;padding:32px;font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #2a2b28;border-radius:8px;">
      <p style="color:#c8f169;font-size:12px;letter-spacing:1px;text-transform:uppercase;margin:0 0 12px;">BlackStudy password reset</p>
      <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px;color:#f1f0e8;">Your 6-digit code</h1>
      <p style="font-family:monospace;font-size:34px;letter-spacing:8px;font-weight:700;color:#c8f169;margin:0 0 16px;">${escapeHtml(params.code)}</p>
      <p style="font-size:15px;line-height:1.6;color:#f1f0e8;margin:0 0 20px;">Enter this code to choose a new password. It expires in ${params.expiresMinutes} minutes.</p>
      <a href="${escapeHtml(params.resetUrl)}" style="display:inline-block;background:#c8f169;color:#0b0d0c;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:4px;">Reset password</a>
      <p style="font-size:13px;line-height:1.6;color:#96958f;margin:20px 0 0;">If you did not ask for this, ignore the email. Your current password still works.</p>
    </div>
  `.trim();

  try {
    const sent = await sendWithProvider(config, {
      toEmail: params.toEmail,
      toName: params.recipientName,
      subject,
      text,
      html,
    });
    return sent ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

/**
 * Diary PIN recovery. The code only opens the "choose a new PIN" screen; it
 * cannot read a page or reveal the old PIN, because only a hash is stored.
 */
export async function sendDiaryPinResetEmail(params: {
  toEmail: string;
  recipientName: string;
  code: string;
  expiresMinutes: number;
  recoverUrl: string;
}): Promise<"sent" | "failed"> {
  const config = readEmailConfig();
  if (!config.configured || !config.provider) {
    if (!warnedAboutMissingConfig) {
      warnedAboutMissingConfig = true;
      console.warn(
        "[email] Diary PIN recovery is disabled: set BREVO_API_KEY (or SMTP2GO_API_KEY/SENDGRID_API_KEY/RESEND_API_KEY) and EMAIL_FROM on the Worker.",
      );
    }
    return "failed";
  }

  const subject = `Your BlackStudy diary PIN reset code: ${params.code}`;
  const text = [
    `Hi ${params.recipientName},`,
    "",
    `Your BlackStudy diary PIN reset code is ${params.code}.`,
    "",
    `Enter it at ${params.recoverUrl} to choose a new four-digit PIN. The code expires in ${params.expiresMinutes} minutes.`,
    "",
    "Your pages stay exactly where they are. A reset replaces the PIN; it cannot reveal the old one.",
    "",
    "If you did not ask for this, ignore the email. Your current PIN still works.",
  ].join("\n");

  const html = `
    <div style="background:#0b0d0c;color:#f1f0e8;padding:32px;font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #2a2b28;border-radius:8px;">
      <p style="color:#c8f169;font-size:12px;letter-spacing:1px;text-transform:uppercase;margin:0 0 12px;">BlackStudy diary lock</p>
      <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px;color:#f1f0e8;">Your 6-digit reset code</h1>
      <p style="font-family:monospace;font-size:34px;letter-spacing:8px;font-weight:700;color:#c8f169;margin:0 0 16px;">${escapeHtml(params.code)}</p>
      <p style="font-size:15px;line-height:1.6;color:#f1f0e8;margin:0 0 20px;">Enter this code to choose a new four-digit PIN. It expires in ${params.expiresMinutes} minutes. Your pages stay exactly where they are.</p>
      <a href="${escapeHtml(params.recoverUrl)}" style="display:inline-block;background:#c8f169;color:#0b0d0c;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:4px;">Choose a new PIN</a>
      <p style="font-size:13px;line-height:1.6;color:#96958f;margin:20px 0 0;">If you did not ask for this, ignore the email. Your current PIN still works.</p>
    </div>
  `.trim();

  try {
    const sent = await sendWithProvider(config, {
      toEmail: params.toEmail,
      toName: params.recipientName,
      subject,
      text,
      html,
    });
    return sent ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
