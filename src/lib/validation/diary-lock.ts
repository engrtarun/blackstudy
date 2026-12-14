import { z } from "zod";
import { isDiaryAutoLockSeconds } from "@/lib/diary-auto-lock";

const pin = z
  .string()
  .trim()
  .regex(/^\d{4}$/, "Enter exactly four digits.");

const password = z
  .string()
  .min(1, "Enter your account password.")
  .max(200, "That password is too long.");

export const diaryPinSetSchema = z
  .object({ pin, confirmPin: pin, password })
  .refine((value) => value.pin === value.confirmPin, {
    path: ["confirmPin"],
    message: "Those PINs did not match. Start again.",
  });

export const diaryPinChangeSchema = z
  .object({ currentPin: pin, pin, confirmPin: pin, password })
  .refine((value) => value.pin === value.confirmPin, {
    path: ["confirmPin"],
    message: "Those PINs did not match. Start again.",
  });

export const diaryPinRemoveSchema = z.object({ currentPin: pin, password });

export const diaryPinUnlockSchema = z.object({ pin });

export const diaryAutoLockSchema = z.object({
  autoLockSeconds: z.coerce
    .number()
    .int()
    .refine((value) => isDiaryAutoLockSeconds(value), {
      message: "Choose when the book should close.",
    }),
});

export const diaryPasswordUnlockSchema = z.object({ password });

export const diaryPinRecoveryRequestSchema = z.object({
  website: z.string().max(200).optional(),
  startedAt: z.string().max(30).optional(),
});

export const diaryPinRecoveryVerifySchema = z.object({
  challengeId: z.string().uuid("That recovery request is no longer valid."),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the six-digit code from the email."),
});

export const diaryPinRecoveryCompleteSchema = z
  .object({ pin, confirmPin: pin })
  .refine((value) => value.pin === value.confirmPin, {
    path: ["confirmPin"],
    message: "Those PINs did not match. Start again.",
  });

export const diaryGrantDecisionSchema = z.object({
  grantId: z.string().uuid("That request is no longer valid."),
  decision: z.enum(["approve", "deny"]),
  pin: z.string().trim().optional(),
});
