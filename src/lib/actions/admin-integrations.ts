"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { integrations } from "@/db/schema";
import { logAdminAction } from "@/lib/admin-audit";
import { assertSameOrigin, getAdminSession } from "@/lib/security";

const RETURN_TO = "/admin/integrations";

const idSchema = z.string().uuid();

const inputSchema = z.object({
  name: z.string().trim().min(2, "Name is too short.").max(80, "Name is too long."),
  kind: z.enum(["mcp", "api", "plugin", "webhook"]),
  endpoint: z
    .string()
    .trim()
    .min(1, "Endpoint is required.")
    .max(500, "Endpoint is too long.")
    .refine(
      (value) => value.startsWith("/") || /^https:\/\//i.test(value),
      "Use a path starting with / or an https URL.",
    ),
  description: z.string().trim().max(280).optional().default(""),
  authEnv: z
    .string()
    .trim()
    .max(80)
    .refine(
      (value) => value === "" || /^[A-Z][A-Z0-9_]*$/.test(value),
      "Use an env var name such as CLOUDFLARE_API_TOKEN, not a value.",
    )
    .optional()
    .default(""),
  notes: z.string().trim().max(500).optional().default(""),
  enabled: z.enum(["0", "1"]).optional().default("1"),
});

async function requireAdmin() {
  if (!(await assertSameOrigin())) redirect(`${RETURN_TO}?error=origin`);
  if (!(await getAdminSession())) redirect("/admin/login");
}

function valuesFrom(parsed: z.infer<typeof inputSchema>) {
  return {
    name: parsed.name,
    kind: parsed.kind,
    endpoint: parsed.endpoint,
    description: parsed.description ?? "",
    authEnv: parsed.authEnv?.trim() || null,
    enabled: parsed.enabled !== "0",
    notes: parsed.notes ?? "",
  };
}

async function duplicateName(name: string, exceptId?: string) {
  const db = await getDb();
  const where = exceptId
    ? and(eq(integrations.name, name), ne(integrations.id, exceptId))
    : eq(integrations.name, name);
  const [row] = await db.select({ id: integrations.id }).from(integrations).where(where).limit(1);
  return Boolean(row);
}

export async function createIntegrationAction(formData: FormData) {
  await requireAdmin();

  const parsed = inputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${RETURN_TO}?error=invalid`);
  if (await duplicateName(parsed.data.name)) redirect(`${RETURN_TO}?error=duplicate`);

  const db = await getDb();
  const now = new Date().toISOString();
  const values = valuesFrom(parsed.data);

  try {
    await db.insert(integrations).values({
      id: crypto.randomUUID(),
      ...values,
      status: "unknown",
      lastCheckedAt: null,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    redirect(`${RETURN_TO}?error=duplicate`);
  }

  await logAdminAction({
    action: "integration.create",
    targetType: "integration",
    targetLabel: values.name,
    metadata: { kind: values.kind, endpoint: values.endpoint, enabled: values.enabled },
  });

  revalidatePath(RETURN_TO);
  redirect(`${RETURN_TO}?done=created`);
}

export async function updateIntegrationAction(formData: FormData) {
  await requireAdmin();

  const parsed = inputSchema.extend({ id: idSchema }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${RETURN_TO}?error=invalid`);

  const db = await getDb();
  const [current] = await db
    .select()
    .from(integrations)
    .where(eq(integrations.id, parsed.data.id))
    .limit(1);
  if (!current) redirect(`${RETURN_TO}?error=missing`);
  if (await duplicateName(parsed.data.name, current.id)) {
    redirect(`${RETURN_TO}?edit=${current.id}&error=duplicate`);
  }

  const values = valuesFrom(parsed.data);
  try {
    await db
      .update(integrations)
      .set({ ...values, updatedAt: new Date().toISOString() })
      .where(eq(integrations.id, current.id));
  } catch {
    redirect(`${RETURN_TO}?edit=${current.id}&error=duplicate`);
  }

  await logAdminAction({
    action: "integration.update",
    targetType: "integration",
    targetId: current.id,
    targetLabel: values.name,
    metadata: {
      before: { kind: current.kind, endpoint: current.endpoint, enabled: current.enabled },
      after: { kind: values.kind, endpoint: values.endpoint, enabled: values.enabled },
    },
  });

  revalidatePath(RETURN_TO);
  redirect(`${RETURN_TO}?done=updated`);
}

export async function toggleIntegrationAction(formData: FormData) {
  await requireAdmin();

  const parsed = z
    .object({ id: idSchema, enabled: z.enum(["0", "1"]) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${RETURN_TO}?error=invalid`);

  const db = await getDb();
  const [current] = await db
    .select()
    .from(integrations)
    .where(eq(integrations.id, parsed.data.id))
    .limit(1);
  if (!current) redirect(`${RETURN_TO}?error=missing`);

  const enabled = parsed.data.enabled === "1";
  await db
    .update(integrations)
    .set({ enabled, updatedAt: new Date().toISOString() })
    .where(eq(integrations.id, current.id));

  await logAdminAction({
    action: enabled ? "integration.enable" : "integration.disable",
    targetType: "integration",
    targetId: current.id,
    targetLabel: current.name,
  });

  revalidatePath(RETURN_TO);
  redirect(`${RETURN_TO}?done=${enabled ? "enabled" : "disabled"}`);
}

export async function deleteIntegrationAction(formData: FormData) {
  await requireAdmin();

  const parsed = z.object({ id: idSchema }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${RETURN_TO}?error=invalid`);

  const db = await getDb();
  const [current] = await db
    .select()
    .from(integrations)
    .where(eq(integrations.id, parsed.data.id))
    .limit(1);
  if (!current) redirect(`${RETURN_TO}?error=missing`);

  await db.delete(integrations).where(eq(integrations.id, current.id));

  await logAdminAction({
    action: "integration.delete",
    targetType: "integration",
    targetLabel: current.name,
    metadata: { kind: current.kind, endpoint: current.endpoint },
  });

  revalidatePath(RETURN_TO);
  redirect(`${RETURN_TO}?done=deleted`);
}

export async function checkIntegrationAction(formData: FormData) {
  await requireAdmin();

  const parsed = z.object({ id: idSchema }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${RETURN_TO}?error=invalid`);

  const db = await getDb();
  const [current] = await db
    .select()
    .from(integrations)
    .where(eq(integrations.id, parsed.data.id))
    .limit(1);
  if (!current) redirect(`${RETURN_TO}?error=missing`);

  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  if (!host) redirect(`${RETURN_TO}?error=host`);

  const internal = current.endpoint.startsWith("/");
  const proto =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  const url = internal ? `${proto}://${host}${current.endpoint}` : current.endpoint;

  let status: "ok" | "failing" = "failing";
  let httpStatus: number | null = null;
  let error: string | null = null;

  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "manual",
      headers: {
        accept: "application/json, text/plain, */*",
        "user-agent": "BlackStudy integration check",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    httpStatus = response.status;
    const failing = response.status >= 500 || (internal && response.status === 404);
    status = failing ? "failing" : "ok";
    if (response.status >= 400) {
      error = `HTTP ${response.status}${failing ? "" : " (reachable)"}`;
    }
  } catch (cause) {
    error = cause instanceof Error ? cause.message.slice(0, 160) : "Request failed.";
  }

  const now = new Date().toISOString();
  await db
    .update(integrations)
    .set({ status, lastCheckedAt: now, lastError: error, updatedAt: now })
    .where(eq(integrations.id, current.id));

  await logAdminAction({
    action: "integration.check",
    targetType: "integration",
    targetId: current.id,
    targetLabel: current.name,
    metadata: { status, httpStatus, endpoint: current.endpoint },
  });

  revalidatePath(RETURN_TO);
  redirect(`${RETURN_TO}?done=checked`);
}
