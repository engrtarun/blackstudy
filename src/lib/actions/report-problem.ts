"use server";

import { getDb } from "@/db";
import { adminAuditLog } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { assertSameOrigin, getClientIp, hashIp, rateLimit } from "@/lib/security";

export type ReportProblemState = {
  ok: boolean;
  message: string;
};

const VALID_CATEGORIES = new Set([
  "bug",
  "content",
  "account",
  "feature",
  "other",
]);

export async function submitProblemReport(
  _prevState: ReportProblemState,
  formData: FormData,
): Promise<ReportProblemState> {
  if (!(await assertSameOrigin())) {
    return {
      ok: false,
      message: "Request origin could not be verified. Please reload and try again.",
    };
  }

  const categoryRaw = String(formData.get("category") ?? "bug").trim().toLowerCase();
  const category = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : "other";
  const description = String(formData.get("description") ?? "").trim();
  const pageUrl = String(formData.get("pageUrl") ?? "").trim().slice(0, 300);
  const contactEmail = String(formData.get("contactEmail") ?? "").trim().slice(0, 160);

  if (description.length < 10) {
    return {
      ok: false,
      message: "Please describe the problem in at least 10 characters.",
    };
  }
  if (description.length > 2000) {
    return {
      ok: false,
      message: "Please keep the description under 2000 characters.",
    };
  }

  try {
    const [user, ip, db] = await Promise.all([
      getCurrentUser(),
      getClientIp(),
      getDb(),
    ]);
    const ipDigest = await hashIp(ip);

    const limitResult = await rateLimit("problem-report", ip, 8, 3600);
    if (!limitResult.allowed) {
      return {
        ok: false,
        message: "Too many reports submitted recently. Please try again later.",
      };
    }

    await db.insert(adminAuditLog).values({
      id: `rpt_${crypto.randomUUID()}`,
      action: "user_problem_report",
      targetType: "site_report",
      targetId: user?.id ?? null,
      targetLabel: category,
      reason: description,
      metadata: JSON.stringify({
        category,
        pageUrl: pageUrl || null,
        contactEmail: user?.email ?? (contactEmail || null),
        username: user?.username ?? null,
        name: user?.name ?? null,
      }),
      ipHash: ipDigest,
      createdAt: new Date().toISOString(),
    });

    return {
      ok: true,
      message: "Report received. Thanks for helping improve BlackStudy.",
    };
  } catch {
    return {
      ok: false,
      message: "Could not submit your report right now. Please try again in a moment.",
    };
  }
}
