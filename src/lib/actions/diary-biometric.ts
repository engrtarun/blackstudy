"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { getCurrentUser } from "@/lib/auth";
import { assertSameOrigin, getClientIp, rateLimit } from "@/lib/security";
import { checkDiaryPin, getDiaryLockState, isDiaryUnlockedForSession } from "@/lib/diary-lock";
import {
  beginBiometricRegistration,
  beginBiometricUnlock,
  finishBiometricRegistration,
  finishBiometricUnlock,
  removeBiometricDevice,
} from "@/lib/diary-webauthn";

/**
 * Device unlock is a convenience on top of the PIN, never a replacement: the
 * PIN must exist first, and adding a device requires typing it on this page.
 */
export async function addBiometricDevice(input: { pin: string; label: string }) {
  if (!(await assertSameOrigin())) {
    return { ok: false as const, message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, message: "Your sign-in expired. Sign in again." };

  const ip = await getClientIp();
  const limit = await rateLimit("diary:biometric-add", `${user.id}:${ip}`, 10, 3600);
  if (!limit.allowed) {
    return {
      ok: false as const,
      message: `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  const lock = await getDiaryLockState(user.id);
  if (!lock.enabled) {
    return { ok: false as const, message: "Set a diary PIN first, then add this device." };
  }

  const pin = input.pin.replace(/\D/g, "");
  if (pin.length !== 4) {
    return { ok: false as const, message: "Enter your four-digit PIN." };
  }

  const check = await checkDiaryPin(user.id, pin);
  if (!check.ok) {
    if (check.reason === "locked") {
      return {
        ok: false as const,
        message: `Too many wrong tries. Wait ${check.retryAfterSeconds} seconds, then try again.`,
      };
    }
    return {
      ok: false as const,
      message:
        check.attemptsLeft > 0
          ? `That PIN is not right. ${check.attemptsLeft} ${check.attemptsLeft === 1 ? "try" : "tries"} left before a short wait.`
          : "That PIN is not right.",
    };
  }

  const label = input.label.trim().slice(0, 60) || "This device";
  return beginBiometricRegistration({
    userId: user.id,
    username: user.username,
    displayName: user.name,
  }).then((result) =>
    result.ok ? { ok: true as const, options: result.options, label } : result,
  );
}

export async function finishBiometricDevice(input: {
  response: RegistrationResponseJSON;
  label: string;
}) {
  if (!(await assertSameOrigin())) {
    return { ok: false as const, message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, message: "Your sign-in expired. Sign in again." };

  const result = await finishBiometricRegistration({
    userId: user.id,
    response: input.response,
    label: input.label.trim().slice(0, 60) || "This device",
  });
  if (result.ok) revalidatePath("/settings/diary-lock");
  return result;
}

export async function startBiometricUnlock() {
  if (!(await assertSameOrigin())) {
    return { ok: false as const, message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, message: "Your sign-in expired. Sign in again." };

  const lock = await getDiaryLockState(user.id);
  if (!lock.enabled) return { ok: false as const, message: "No diary PIN is set." };
  if (await isDiaryUnlockedForSession(user.id)) {
    return { ok: true as const, alreadyOpen: true as const, options: null };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("diary:biometric-unlock", `${user.id}:${ip}`, 30, 300);
  if (!limit.allowed) {
    return {
      ok: false as const,
      message: `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  const result = await beginBiometricUnlock(user.id);
  if (!result.ok) return result;
  return { ok: true as const, alreadyOpen: false as const, options: result.options };
}

export async function finishBiometricUnlockAction(input: {
  response: AuthenticationResponseJSON;
}) {
  if (!(await assertSameOrigin())) {
    return { ok: false as const, message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, message: "Your sign-in expired. Sign in again." };

  return finishBiometricUnlock({ userId: user.id, response: input.response });
}

export async function removeBiometricDeviceAction(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/settings/diary-lock?device=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/diary-lock");

  const credentialId = String(formData.get("deviceId") ?? "");
  if (credentialId.length < 10 || credentialId.length > 500) {
    redirect("/settings/diary-lock");
  }

  await removeBiometricDevice(user.id, credentialId);
  revalidatePath("/settings/diary-lock");
  redirect("/settings/diary-lock?device=removed");
}
