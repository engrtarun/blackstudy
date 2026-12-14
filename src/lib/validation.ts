import { z } from "zod";

const controlCharacters = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} needs at least ${min} characters.`)
    .max(max, `${label} must be under ${max} characters.`)
    .transform((value) => value.replace(controlCharacters, ""));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value.replace(controlCharacters, "") : undefined));

const httpUrl = z
  .string()
  .trim()
  .min(8, "Add the full link, including https://.")
  .max(2000, "That link is too long.")
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return (
        (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        !parsed.username &&
        !parsed.password
      );
    } catch {
      return false;
    }
  }, "Use a valid http or https link.");

const uuid = z
  .string()
  .trim()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Unknown record.");

export const resourceKind = z.enum(["note", "paper", "video", "resource"]);
export const reviewStatus = z.enum(["approved", "rejected"]);

export const reviewSchema = z.object({
  resourceId: z.union([uuid, z.literal("")]).optional(),
  name: text(2, 40, "Name"),
  course: optionalText(60),
  rating: z.coerce.number().int().min(1, "Choose a rating.").max(5),
  body: text(10, 600, "Review"),
});

export const contributionSchema = z.object({
  kind: resourceKind,
  title: text(4, 120, "Title"),
  description: text(20, 600, "Description"),
  url: httpUrl,
  subjectId: uuid,
  contributorName: text(2, 40, "Name"),
});

export const adminLoginSchema = z.object({
  password: z.string().min(1, "Enter the admin password.").max(200),
});

export const contributionDecisionSchema = z.object({
  id: uuid,
  decision: z.enum(["approve", "reject"]),
});

export const reviewDecisionSchema = z.object({
  id: uuid,
  decision: z.enum(["hide", "restore"]),
});

export const purgeSchema = z.object({
  confirm: z.literal("purge"),
});

const spamFields = {
  website: z.string().max(200).optional(),
  startedAt: z.string().max(30).optional(),
  "cf-turnstile-response": z.string().max(2048).optional(),
};

export const reviewSubmissionSchema = reviewSchema.extend(spamFields);
export const contributionSubmissionSchema = contributionSchema.extend(spamFields);

export type ReviewInput = z.infer<typeof reviewSchema>;
export type ContributionInput = z.infer<typeof contributionSchema>;

export type ActionState = {
  status: "idle" | "success" | "error" | "otp";
  message?: string;
  errors?: Record<string, string[]>;
  /** Step-one signup result: the pending email challenge to verify. */
  challengeId?: string;
  /** Masked address for display, e.g. `aa***@gmail.com`. */
  maskedEmail?: string;
  /** Optional wait for forms that can be rate-limited or locked. */
  retryAfterSeconds?: number;
  /** Where to go once a gate has opened. Client animates, then navigates. */
  redirectTo?: string;
};

export const idleState: ActionState = { status: "idle" };

export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (result[key] ??= []).push(issue.message);
  }
  return result;
}

export function isHttpUrl(value: string) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
