import { z } from "zod";
import { ARTICLE_ACCENTS, ARTICLE_THEMES } from "@/lib/article-theme";
import { isHexColor, normaliseHex } from "@/lib/article-color";

const controlCharacters = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const articleControlCharacters = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const hexColour = z
  .string()
  .trim()
  .max(7, "Use a hex colour like #c8f169.")
  .optional()
  .transform((value) => (value ? normaliseHex(value) ?? value : ""))
  .refine((value) => !value || isHexColor(value), "Use a 3- or 6-digit hex colour.");

const uuid = z
  .string()
  .trim()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Unknown record.");

const spamFields = {
  website: z.string().max(200).optional(),
  startedAt: z.string().max(30).optional(),
  "cf-turnstile-response": z.string().max(2048).optional(),
};

export function isSafeMediaOrHttpUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^\/api\/media\/[0-9a-f-]{36}$/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

export type ParsedContact =
  | { kind: "email"; value: string }
  | { kind: "phone"; value: string };

const GMAIL_RE = /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@gmail\.com$/;

/**
 * Accept only `@gmail.com` addresses or valid phone numbers (Indian 10-digit
 * mobiles normalize to `+91...`; international E.164 numbers stay normalized).
 * Other email providers and disposable domains are rejected.
 */
export function parseGmailOrPhone(raw: string): ParsedContact | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes("@")) {
    const lower = trimmed.toLowerCase();
    if (lower.includes("..") || !GMAIL_RE.test(lower)) return null;
    return { kind: "email", value: lower };
  }

  const compact = trimmed.replace(/[\s\-().]/g, "");
  if (/^[6-9]\d{9}$/.test(compact)) {
    return { kind: "phone", value: `+91${compact}` };
  }
  if (/^0[6-9]\d{9}$/.test(compact)) {
    return { kind: "phone", value: `+91${compact.slice(1)}` };
  }
  if (/^91[6-9]\d{9}$/.test(compact)) {
    return { kind: "phone", value: `+${compact}` };
  }
  if (/^\+91[6-9]\d{9}$/.test(compact)) {
    return { kind: "phone", value: compact };
  }
  if (/^\+[1-9]\d{7,14}$/.test(compact) && !compact.startsWith("+91")) {
    return { kind: "phone", value: compact };
  }
  return null;
}

export const RESERVED_USERNAMES = new Set([
  "admin",
  "api",
  "articles",
  "dashboard",
  "login",
  "signup",
  "write",
  "library",
  "subjects",
  "exams",
  "notes",
  "papers",
  "videos",
  "resources",
  "about",
  "privacy",
  "terms",
  "contribute",
  "reviews",
  "bookmarks",
  "cbse",
  "u",
  "root",
  "support",
  "help",
  "blackstudy",
]);

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username needs at least 3 characters.")
  .max(30, "Username must be under 30 characters.")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9_-]{2,29}$/,
    "Use letters, numbers, underscores or hyphens.",
  )
  .refine((v) => !RESERVED_USERNAMES.has(v.toLowerCase()), "That username is reserved.");

export const signupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name needs at least 2 characters.")
      .max(50, "Name must be under 50 characters.")
      .transform((v) => v.replace(controlCharacters, "")),
    username: usernameSchema,
    contact: z
      .string()
      .trim()
      .min(7, "Enter a @gmail.com address or a valid phone number.")
      .max(120, "That contact is too long.")
      .refine(
        (v) => parseGmailOrPhone(v) !== null,
        "Only @gmail.com addresses or valid phone numbers are allowed.",
      ),
    password: z
      .string()
      .min(8, "Password needs at least 8 characters.")
      .max(128, "Password must be under 128 characters."),
    confirmPassword: z.string().min(1, "Confirm your password."),
    // Phone sign-ups use this Gmail for the verification code, article drop
    // alerts, and as a second way to sign in later.
    alertsEmail: z
      .string()
      .trim()
      .max(120, "Email is too long.")
      .optional()
      .transform((v) => (v ? v.toLowerCase() : ""))
      .refine(
        (v) => !v || parseGmailOrPhone(v)?.kind === "email",
        "Use a @gmail.com address or leave this blank.",
      ),
    next: z.string().max(200).optional(),
  })
  .extend(spamFields)
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  })
  .superRefine((data, ctx) => {
    // A phone number cannot receive a free OTP (SMS costs money), so the
    // account is verified through this Gmail instead.
    if (parseGmailOrPhone(data.contact)?.kind === "phone" && !data.alertsEmail) {
      ctx.addIssue({
        code: "custom",
        path: ["alertsEmail"],
        message: "Add a Gmail address to verify your account.",
      });
    }
  });

export const signupOtpSchema = z.object({
  challengeId: uuid,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from the email."),
});

export const signupChallengeSchema = z.object({
  challengeId: uuid,
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Enter your Gmail, phone number or username.")
    .max(120, "That login is too long.")
    .refine(
      (v) => !v.includes("@") || parseGmailOrPhone(v) !== null,
      "Only @gmail.com addresses, phone numbers or usernames are supported.",
    ),
  password: z.string().min(1, "Enter your password.").max(128),
  next: z.string().max(200).optional(),
});

export const articleSubmissionSchema = z
  .object({
    articleId: z.union([uuid, z.literal("")]).optional(),
    title: z
      .string()
      .trim()
      .min(4, "Title needs at least 4 characters.")
      .max(140, "Title must be under 140 characters.")
      .transform((v) => v.replace(controlCharacters, "")),
    summary: z
      .string()
      .trim()
      .max(300, "Summary must be under 300 characters.")
      .optional()
      .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
    subjectId: z.union([uuid, z.literal("")]).optional(),
    coverImageUrl: z
      .string()
      .trim()
      .max(2000, "Cover link is too long.")
      .optional()
      .transform((v) => v ?? "")
      .refine((v) => !v || isSafeMediaOrHttpUrl(v), "Use an uploaded image or a valid http/https image link."),
    tags: z
      .string()
      .trim()
      .max(200, "Keep tags under 200 characters.")
      .optional()
      .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
    seoTitle: z
      .string()
      .trim()
      .max(120, "SEO title must be under 120 characters.")
      .optional()
      .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
    metaDescription: z
      .string()
      .trim()
      .max(240, "Meta description must be under 240 characters.")
      .optional()
      .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
    canonicalUrl: z
      .string()
      .trim()
      .max(2000, "Canonical URL is too long.")
      .optional()
      .transform((v) => v ?? "")
      .refine(
        (v) => !v || isSafeHttpUrlOnly(v) || /^\/articles\/[a-z0-9-]+$/i.test(v),
        "Canonical URL must be a valid https:// URL or /articles/... path.",
      ),
    coverImageCredit: z
      .string()
      .trim()
      .max(200, "Image credit must be under 200 characters.")
      .optional()
      .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
    theme: z.enum(ARTICLE_THEMES).default("auto"),
    accent: z.enum(ARTICLE_ACCENTS).default("auto"),
    coverColor: hexColour,
    themeHex: hexColour,
    accentHex: hexColour,
    seriesTitle: z
      .string()
      .trim()
      .max(80, "Series title must be under 80 characters.")
      .optional()
      .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
    seriesOrder: z
      .union([z.literal(""), z.coerce.number().int().min(1, "Part must be 1 or more.").max(200)])
      .optional(),
    content: z
      .string()
      .trim()
      .min(20, "Write at least 20 characters for the article body.")
      .max(40_000, "Article body must stay under 40,000 characters.")
      .transform((v) => v.replace(articleControlCharacters, "")),
    contentJson: z
      .string()
      .max(120_000, "Article content payload is too large.")
      .optional()
      .transform((v) => (v ? v.trim() : "")),
    /** UTC ISO. The form sends the converted value, never a local wall clock. */
    scheduledFor: z
      .string()
      .trim()
      .max(40, "That date is too long.")
      .optional()
      .transform((v) => v ?? "")
      .refine((v) => !v || Number.isFinite(Date.parse(v)), "Pick a valid date and time."),
    intent: z.enum(["publish", "draft", "schedule"]).default("publish"),
  })
  .extend(spamFields)
  .superRefine((data, ctx) => {
    // A cover is mandatory for anything that can become public. Drafts are the
    // only state allowed to wait for one.
    if (data.intent !== "draft" && !data.coverImageUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["coverImageUrl"],
        message: "Add a cover image or GIF before publishing or scheduling.",
      });
    }
    if (data.theme === "custom" && !data.themeHex) {
      ctx.addIssue({
        code: "custom",
        path: ["themeHex"],
        message: "Pick a background colour or switch back to Auto.",
      });
    }
    if (data.accent === "custom" && !data.accentHex) {
      ctx.addIssue({
        code: "custom",
        path: ["accentHex"],
        message: "Enter a link colour or switch back to Auto.",
      });
    }
    if (data.intent !== "schedule") return;
    if (!data.scheduledFor) {
      ctx.addIssue({
        code: "custom",
        path: ["scheduledFor"],
        message: "Pick the date and time this article should go live.",
      });
      return;
    }
    const when = Date.parse(data.scheduledFor);
    if (!Number.isFinite(when)) return;
    if (when < Date.now() + 5 * 60_000) {
      ctx.addIssue({
        code: "custom",
        path: ["scheduledFor"],
        message: "Pick a time at least 5 minutes from now.",
      });
    }
    if (when > Date.now() + 365 * 86_400_000) {
      ctx.addIssue({
        code: "custom",
        path: ["scheduledFor"],
        message: "Pick a time within the next year.",
      });
    }
  });

export function isSafeHttpUrlOnly(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

const optionalHttpsUrl = (label: string) =>
  z
    .string()
    .trim()
    .max(300, `${label} link is too long.`)
    .optional()
    .transform((v) => v ?? "")
    .refine((v) => !v || isSafeHttpUrlOnly(v), `${label} must be a valid http:// or https:// URL.`);

export type UserSocialLinks = {
  github?: string;
  linkedin?: string;
  instagram?: string;
  youtube?: string;
  x?: string;
  customLinks?: { label: string; url: string }[];
};

export function parseSocialLinks(raw: string | null | undefined): UserSocialLinks {
  if (!raw) return {};
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    const pick = (key: string) =>
      typeof data[key] === "string" && isSafeHttpUrlOnly(data[key]) ? data[key] : undefined;
    const customLinks = Array.isArray(data.customLinks)
      ? data.customLinks
          .filter(
            (item): item is { label: string; url: string } =>
              Boolean(
                item &&
                  typeof item === "object" &&
                  typeof (item as { label?: unknown }).label === "string" &&
                  typeof (item as { url?: unknown }).url === "string" &&
                  isSafeHttpUrlOnly((item as { url: string }).url),
              ),
          )
          .slice(0, 5)
          .map((item) => ({
            label: item.label.trim().slice(0, 40) || "Link",
            url: item.url.trim(),
          }))
      : [];
    return {
      github: pick("github"),
      linkedin: pick("linkedin"),
      instagram: pick("instagram"),
      youtube: pick("youtube"),
      x: pick("x"),
      customLinks: customLinks.length > 0 ? customLinks : undefined,
    };
  } catch {
    return {};
  }
}

export const profileUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Display name needs at least 2 characters.")
    .max(50, "Display name must be under 50 characters.")
    .transform((v) => v.replace(controlCharacters, "")),
  username: usernameSchema.optional(),
  // Private drop-alert address. Phone accounts start with no email.
  email: z
    .string()
    .trim()
    .max(120, "Email is too long.")
    .optional()
    .transform((v) => (v ? v.toLowerCase() : ""))
    .refine(
      (v) => !v || parseGmailOrPhone(v)?.kind === "email",
      "Use a @gmail.com address or leave this blank.",
    ),
  bio: z
    .string()
    .trim()
    .max(280, "Bio must be under 280 characters.")
    .optional()
    .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
  location: z
    .string()
    .trim()
    .max(80, "Location must be under 80 characters.")
    .optional()
    .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
  website: optionalHttpsUrl("Website"),
  github: optionalHttpsUrl("GitHub"),
  linkedin: optionalHttpsUrl("LinkedIn"),
  instagram: optionalHttpsUrl("Instagram"),
  youtube: optionalHttpsUrl("YouTube"),
  x: optionalHttpsUrl("X / Twitter"),
  customLinksJson: z.string().max(4000).optional(),
  customLabel1: z.string().trim().max(40).optional().transform((v) => (v ? v.replace(controlCharacters, "") : "")),
  customUrl1: optionalHttpsUrl("Custom link 1"),
  customLabel2: z.string().trim().max(40).optional().transform((v) => (v ? v.replace(controlCharacters, "") : "")),
  customUrl2: optionalHttpsUrl("Custom link 2"),
});

export const avatarUpdateSchema = z.object({
  avatarUrl: z
    .string()
    .trim()
    .max(2000, "Avatar URL is too long.")
    .refine(
      (v) => v === "" || isSafeMediaOrHttpUrl(v),
      "Use a valid uploaded image or https:// URL.",
    ),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().max(128).optional().transform((v) => v ?? ""),
    newPassword: z
      .string()
      .min(8, "New password needs at least 8 characters.")
      .max(128, "Password must be under 128 characters."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const articleDeleteSchema = z.object({
  id: uuid,
});

export const followTargetSchema = z.object({
  targetUserId: uuid,
});

export const adminCreateUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name needs at least 2 characters.")
    .max(50, "Name must be under 50 characters.")
    .transform((v) => v.replace(controlCharacters, "")),
  username: usernameSchema,
  contact: z
    .string()
    .trim()
    .min(7, "Enter a @gmail.com address or phone number.")
    .max(120, "Contact is too long.")
    .refine(
      (v) => parseGmailOrPhone(v) !== null,
      "Only @gmail.com addresses or valid phone numbers are allowed.",
    ),
  password: z
    .string()
    .min(8, "Password needs at least 8 characters.")
    .max(128, "Password must be under 128 characters."),
  bio: z
    .string()
    .trim()
    .max(280, "Bio must be under 280 characters.")
    .optional()
    .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
  role: z.enum(["member", "trusted", "banned"]).default("member"),
  verifiedBadge: z.string().optional(),
});

export const adminUpdateUserSchema = z.object({
  id: uuid,
  name: z
    .string()
    .trim()
    .min(2, "Name needs at least 2 characters.")
    .max(50, "Name must be under 50 characters.")
    .transform((v) => v.replace(controlCharacters, "")),
  username: usernameSchema,
  email: z
    .string()
    .trim()
    .max(120, "Email is too long.")
    .optional()
    .transform((v) => (v ? v.toLowerCase() : ""))
    .refine(
      (v) => !v || (parseGmailOrPhone(v)?.kind === "email"),
      "Only @gmail.com addresses are supported.",
    ),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number is too long.")
    .optional()
    .transform((v) => v ?? "")
    .refine(
      (v) => !v || parseGmailOrPhone(v)?.kind === "phone",
      "Enter a valid phone number or leave blank.",
    ),
  bio: z
    .string()
    .trim()
    .max(280, "Bio must be under 280 characters.")
    .optional()
    .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
  location: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
  website: optionalHttpsUrl("Website"),
  role: z.enum(["member", "trusted", "banned"]).default("member"),
  verifiedBadge: z.string().optional(),
  newPassword: z
    .string()
    .max(128)
    .optional()
    .transform((v) => v ?? "")
    .refine((v) => v === "" || v.length >= 8, "New password needs at least 8 characters."),
});

export const adminToggleVerifiedSchema = z.object({
  id: uuid,
  nextVerified: z.enum(["0", "1"]),
});

export const adminDeleteUserSchema = z.object({
  id: uuid,
});

export const articleModerationSchema = z.object({
  id: uuid,
  decision: z.enum(["publish", "publish_now", "reject", "unpublish", "delete"]),
  rejectionReason: z
    .string()
    .trim()
    .max(300, "Keep the reason under 300 characters.")
    .optional()
    .transform((v) => (v ? v.replace(controlCharacters, "") : "")),
});

export function normalizeArticleTags(raw: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const clean = part
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 28);
    if (clean.length >= 2 && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
      if (result.length >= 6) break;
    }
  }
  return result;
}
