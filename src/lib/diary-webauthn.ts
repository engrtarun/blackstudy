import "server-only";
import { headers } from "next/headers";
import { and, desc, eq, lt } from "drizzle-orm";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { getDb } from "@/db";
import { diaryBiometricCredentials, diaryWebauthnChallenges } from "@/db/schema";
import { logDiaryLockEvent, markDiaryUnlocked } from "@/lib/diary-lock";
import { siteBase } from "@/lib/seo/site";

/**
 * WebAuthn for the diary lock. The authenticator's own fingerprint or face
 * check replaces typing the PIN on this device; the PIN stays the fallback and
 * is never stored on the authenticator.
 */
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const RP_NAME = "BlackStudy";

type Kind = "register" | "unlock";

/** The RP ID is derived from the active request host (falling back to siteBase) so localhost and production both verify cleanly. */
export async function webauthnEnvironment(): Promise<{ rpID: string; origin: string } | null> {
  let reqHost = "";
  let reqProto = "";
  try {
    const h = await headers();
    reqHost = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0]?.trim() ?? "";
    reqProto = (h.get("x-forwarded-proto") ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  } catch {
    reqHost = "";
  }

  let url: URL;
  if (reqHost) {
    const isLocal = reqHost.startsWith("localhost") || reqHost.startsWith("127.0.0.1");
    const proto = reqProto === "http" || reqProto === "https" ? reqProto : isLocal ? "http" : "https";
    try {
      url = new URL(`${proto}://${reqHost}`);
    } catch {
      return null;
    }
  } else {
    try {
      url = new URL(siteBase());
    } catch {
      return null;
    }
  }

  if (url.hostname === "localhost") return { rpID: "localhost", origin: url.origin };
  if (url.protocol !== "https:") return null;
  // RP IDs cannot be IP addresses other than the localhost special case.
  if (/^[\d.]+$/.test(url.hostname) || url.hostname.includes(":")) return null;
  return { rpID: url.hostname, origin: url.origin };
}

function parseTransports(raw: string): string[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function fail(message: string) {
  return { ok: false as const, message };
}

async function storeChallenge(userId: string, kind: Kind, challenge: string) {
  const db = await getDb();
  const now = new Date();
  await db
    .delete(diaryWebauthnChallenges)
    .where(
      and(
        eq(diaryWebauthnChallenges.userId, userId),
        eq(diaryWebauthnChallenges.kind, kind),
      ),
    );
  await db.insert(diaryWebauthnChallenges).values({
    id: crypto.randomUUID(),
    userId,
    challenge,
    kind,
    expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS).toISOString(),
    createdAt: now.toISOString(),
  });
}

/** One challenge, one use. Reading it deletes it even when verification fails. */
async function takeChallenge(userId: string, kind: Kind, now = new Date()) {
  const db = await getDb();
  await db
    .delete(diaryWebauthnChallenges)
    .where(
      and(
        eq(diaryWebauthnChallenges.userId, userId),
        lt(diaryWebauthnChallenges.expiresAt, now.toISOString()),
      ),
    );
  const [row] = await db
    .select({ id: diaryWebauthnChallenges.id, challenge: diaryWebauthnChallenges.challenge })
    .from(diaryWebauthnChallenges)
    .where(
      and(
        eq(diaryWebauthnChallenges.userId, userId),
        eq(diaryWebauthnChallenges.kind, kind),
      ),
    )
    .orderBy(desc(diaryWebauthnChallenges.createdAt))
    .limit(1);
  if (!row) return null;
  await db.delete(diaryWebauthnChallenges).where(eq(diaryWebauthnChallenges.id, row.id));
  return row.challenge;
}

export async function listBiometricDevices(userId: string) {
  const db = await getDb();
  return db
    .select({ id: diaryBiometricCredentials.id, label: diaryBiometricCredentials.deviceLabel })
    .from(diaryBiometricCredentials)
    .where(eq(diaryBiometricCredentials.userId, userId))
    .orderBy(desc(diaryBiometricCredentials.createdAt))
    .limit(10);
}

export async function countBiometricDevices(userId: string) {
  return (await listBiometricDevices(userId)).length;
}

export async function beginBiometricRegistration(input: {
  userId: string;
  username: string;
  displayName: string;
}) {
  const env = await webauthnEnvironment();
  if (!env) {
    return fail("Device unlock needs the site's real https address. Open BlackStudy on its normal domain and try again.");
  }

  const db = await getDb();
  const existing = await db
    .select({ id: diaryBiometricCredentials.id, transports: diaryBiometricCredentials.transports })
    .from(diaryBiometricCredentials)
    .where(eq(diaryBiometricCredentials.userId, input.userId))
    .limit(10);

  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID: env.rpID,
    userName: input.username,
    userDisplayName: input.displayName || input.username,
    userID: new TextEncoder().encode(input.userId),
    attestationType: "none",
    excludeCredentials: existing.map((credential) => ({
      id: credential.id,
      transports: parseTransports(credential.transports),
    })),
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "preferred",
      userVerification: "required",
    },
  });

  await storeChallenge(input.userId, "register", options.challenge);
  return { ok: true as const, options };
}

export async function finishBiometricRegistration(input: {
  userId: string;
  response: RegistrationResponseJSON;
  label: string;
}) {
  const env = await webauthnEnvironment();
  if (!env) return fail("Device unlock is not available on this address.");

  const challenge = await takeChallenge(input.userId, "register");
  if (!challenge) return fail("That request expired. Start again.");

  try {
    const verification = await verifyRegistrationResponse({
      response: input.response,
      expectedChallenge: challenge,
      expectedOrigin: env.origin,
      expectedRPID: env.rpID,
      requireUserVerification: true,
    });
    if (!verification.verified) return fail("This device could not be verified. Try your PIN instead.");

    const { credential } = verification.registrationInfo;
    const now = new Date().toISOString();
    const db = await getDb();
    await db
      .insert(diaryBiometricCredentials)
      .values({
        id: credential.id,
        userId: input.userId,
        publicKey: isoBase64URL.fromBuffer(credential.publicKey),
        signCount: credential.counter,
        transports: JSON.stringify(credential.transports ?? []),
        deviceLabel: input.label,
        createdAt: now,
        lastUsedAt: null,
      })
      .onConflictDoUpdate({
        target: diaryBiometricCredentials.id,
        set: {
          userId: input.userId,
          publicKey: isoBase64URL.fromBuffer(credential.publicKey),
          signCount: credential.counter,
          transports: JSON.stringify(credential.transports ?? []),
          deviceLabel: input.label,
          lastUsedAt: null,
        },
      });

    await logDiaryLockEvent(input.userId, "biometric_added", `Device unlock added: ${input.label}`);
    return { ok: true as const, label: input.label };
  } catch {
    return fail("This device could not be verified. Try your PIN instead.");
  }
}

export async function removeBiometricDevice(userId: string, credentialId: string) {
  const db = await getDb();
  const removed = await db
    .delete(diaryBiometricCredentials)
    .where(
      and(
        eq(diaryBiometricCredentials.id, credentialId),
        eq(diaryBiometricCredentials.userId, userId),
      ),
    )
    .returning({ id: diaryBiometricCredentials.id });
  if (removed.length) {
    await logDiaryLockEvent(userId, "biometric_removed", "Device unlock removed.");
  }
  return removed.length > 0;
}

export async function beginBiometricUnlock(userId: string) {
  const env = await webauthnEnvironment();
  if (!env) return fail("Device unlock is not available on this address.");

  const db = await getDb();
  const credentials = await db
    .select({ id: diaryBiometricCredentials.id, transports: diaryBiometricCredentials.transports })
    .from(diaryBiometricCredentials)
    .where(eq(diaryBiometricCredentials.userId, userId))
    .limit(10);
  if (!credentials.length) return fail("No device is registered for this account yet.");

  const options = await generateAuthenticationOptions({
    rpID: env.rpID,
    allowCredentials: credentials.map((credential) => ({
      id: credential.id,
      transports: parseTransports(credential.transports),
    })),
    userVerification: "required",
  });

  await storeChallenge(userId, "unlock", options.challenge);
  return { ok: true as const, options };
}

export async function finishBiometricUnlock(input: {
  userId: string;
  response: AuthenticationResponseJSON;
}) {
  const env = await webauthnEnvironment();
  if (!env) return fail("Device unlock is not available on this address.");

  const db = await getDb();
  const [credential] = await db
    .select({
      id: diaryBiometricCredentials.id,
      publicKey: diaryBiometricCredentials.publicKey,
      signCount: diaryBiometricCredentials.signCount,
      transports: diaryBiometricCredentials.transports,
      label: diaryBiometricCredentials.deviceLabel,
    })
    .from(diaryBiometricCredentials)
    .where(
      and(
        eq(diaryBiometricCredentials.id, input.response.id),
        eq(diaryBiometricCredentials.userId, input.userId),
      ),
    )
    .limit(1);
  if (!credential) return fail("This device is not registered for the diary. Use your PIN.");

  const challenge = await takeChallenge(input.userId, "unlock");
  if (!challenge) return fail("That unlock request expired. Try again.");

  try {
    const verification = await verifyAuthenticationResponse({
      response: input.response,
      expectedChallenge: challenge,
      expectedOrigin: env.origin,
      expectedRPID: env.rpID,
      credential: {
        id: credential.id,
        publicKey: isoBase64URL.toBuffer(credential.publicKey),
        counter: credential.signCount,
        transports: parseTransports(credential.transports),
      },
      requireUserVerification: true,
    });
    if (!verification.verified) return fail("This device could not be verified. Use your PIN.");

    const now = new Date().toISOString();
    await db
      .update(diaryBiometricCredentials)
      .set({ signCount: verification.authenticationInfo.newCounter, lastUsedAt: now })
      .where(
        and(
          eq(diaryBiometricCredentials.id, credential.id),
          eq(diaryBiometricCredentials.userId, input.userId),
        ),
      );

    if (!(await markDiaryUnlocked(input.userId))) {
      return fail("Your sign-in expired. Sign in again, then unlock.");
    }

    return { ok: true as const, label: credential.label };
  } catch {
    return fail("This device could not be verified. Use your PIN.");
  }
}
